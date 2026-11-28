#include <jni.h>
#include <string>
#include <vector>
#include <mutex>
#include <algorithm>
#include "llama.h"

static std::mutex g_mutex;
static llama_model * g_model = nullptr;
static llama_context * g_ctx = nullptr;
static std::string g_path;

static void release_locked() {
    if (g_ctx) { llama_free(g_ctx); g_ctx = nullptr; }
    if (g_model) { llama_model_free(g_model); g_model = nullptr; }
    g_path.clear();
}

extern "C" JNIEXPORT jstring JNICALL
Java_ir_myschool_planner_MainActivity_nativeGenerate(JNIEnv * env, jobject, jstring jpath, jstring jprompt, jint maxTokens) {
    const char * pathChars = env->GetStringUTFChars(jpath, nullptr);
    const char * promptChars = env->GetStringUTFChars(jprompt, nullptr);
    std::string path(pathChars ? pathChars : "");
    std::string prompt(promptChars ? promptChars : "");
    if (pathChars) env->ReleaseStringUTFChars(jpath, pathChars);
    if (promptChars) env->ReleaseStringUTFChars(jprompt, promptChars);

    std::lock_guard<std::mutex> lock(g_mutex);
    try {
        if (path.empty() || prompt.empty()) return env->NewStringUTF("درخواست خالی است.");

        if (!g_model || g_path != path) {
            release_locked();
            llama_backend_init();

            auto mp = llama_model_default_params();
            mp.n_gpu_layers = 0;
            g_model = llama_model_load_from_file(path.c_str(), mp);
            if (!g_model) return env->NewStringUTF("بارگذاری مدل ناموفق بود؛ فایل مدل یا حافظه آزاد دستگاه را بررسی کنید.");

            // Lower-memory settings for Android tablets with 3–4 GB RAM.
            auto cp = llama_context_default_params();
            cp.n_ctx = 1024;
            cp.n_batch = 64;
            cp.n_ubatch = 32;
            cp.n_threads = 2;
            cp.n_threads_batch = 2;
            cp.flash_attn_type = LLAMA_FLASH_ATTN_TYPE_AUTO;

            g_ctx = llama_init_from_model(g_model, cp);
            if (!g_ctx) {
                release_locked();
                return env->NewStringUTF("ساخت محیط اجرای مدل ناموفق بود؛ احتمالاً حافظه آزاد دستگاه کافی نیست.");
            }
            g_path = path;
        }

        llama_memory_clear(llama_get_memory(g_ctx), true);
        const llama_vocab * vocab = llama_model_get_vocab(g_model);
        // Tokenize through one helper so the prompt can be measured and safely shortened.
        auto tokenize_prompt = [&](const std::string & text, std::vector<llama_token> & out) -> int32_t {
            int32_t count = llama_tokenize(vocab, text.c_str(), (int32_t)text.size(), nullptr, 0, true, true);
            if (count == 0 || count == INT32_MIN) return 0;
            out.resize((size_t)(count < 0 ? -count : count));
            int32_t actual = llama_tokenize(vocab, text.c_str(), (int32_t)text.size(), out.data(), (int32_t)out.size(), true, true);
            if (actual <= 0) return 0;
            out.resize((size_t)actual);
            return actual;
        };

        std::vector<llama_token> tokens;
        int32_t n_prompt = tokenize_prompt(prompt, tokens);
        if (n_prompt <= 0) return env->NewStringUTF("تبدیل پرسش به ورودی مدل ناموفق بود.");

        // Never reject an otherwise valid question just because retrieved book passages
        // consumed the context window. First shorten the retrieved passages, preserving
        // the student's actual question and the teaching instructions.
        int limit = std::max(32, std::min((int)maxTokens, 128));
        const int contextCapacity = 1024;
        if (n_prompt + limit + 8 > contextCapacity) {
            const std::string sourceMarker = "متن‌های مرتبط بازیابی‌شده:";
            const std::string questionMarker = "پرسش دانش‌آموز:";
            size_t sourceAt = prompt.find(sourceMarker);
            size_t questionAt = prompt.find(questionMarker);
            if (sourceAt != std::string::npos && questionAt != std::string::npos && questionAt > sourceAt) {
                std::string prefix = prompt.substr(0, sourceAt + sourceMarker.size());
                std::string suffix = prompt.substr(questionAt);
                const std::string shortened = "\n[برای جا شدن سؤال، متن منابع کوتاه شد.]\n";
                prompt = prefix + shortened + suffix;
                n_prompt = tokenize_prompt(prompt, tokens);
            }
        }
        if (n_prompt <= 0) return env->NewStringUTF("آماده‌سازی متن سؤال ناموفق بود.");
        // Dynamically reserve remaining context for generation instead of failing at a
        // fixed 160-token output budget.
        int availableForAnswer = contextCapacity - n_prompt - 8;
        if (availableForAnswer < 32) {
            return env->NewStringUTF("متن خود سؤال بیش از ظرفیت مدل است؛ لطفاً سؤال را کوتاه‌تر بنویسید.");
        }
        limit = std::min(limit, availableForAnswer);

        llama_batch batch = llama_batch_init(n_prompt > 64 ? n_prompt : 64, 0, 1);
        if (!batch.token || !batch.pos || !batch.n_seq_id || !batch.seq_id || !batch.logits) {
            llama_batch_free(batch);
            return env->NewStringUTF("حافظه کافی برای آماده‌سازی پرسش وجود ندارد.");
        }

        batch.n_tokens = n_prompt;
        for (int i = 0; i < n_prompt; ++i) {
            batch.token[i] = tokens[(size_t)i];
            batch.pos[i] = i;
            batch.n_seq_id[i] = 1;
            batch.seq_id[i][0] = 0;
            batch.logits[i] = (i == n_prompt - 1);
        }

        if (llama_decode(g_ctx, batch) != 0) {
            llama_batch_free(batch);
            return env->NewStringUTF("پردازش ورودی مدل ناموفق بود؛ ممکن است حافظه دستگاه کافی نباشد.");
        }

        auto sp = llama_sampler_chain_default_params();
        llama_sampler * sampler = llama_sampler_chain_init(sp);
        if (!sampler) {
            llama_batch_free(batch);
            return env->NewStringUTF("ساخت نمونه‌گیر مدل ناموفق بود.");
        }
        llama_sampler_chain_add(sampler, llama_sampler_init_top_k(20));
        llama_sampler_chain_add(sampler, llama_sampler_init_top_p(0.90f, 1));
        llama_sampler_chain_add(sampler, llama_sampler_init_temp(0.55f));
        llama_sampler_chain_add(sampler, llama_sampler_init_dist(LLAMA_DEFAULT_SEED));

        std::string output;
        for (int i = 0; i < limit; ++i) {
            llama_token id = llama_sampler_sample(sampler, g_ctx, -1);
            if (llama_vocab_is_eog(vocab, id)) break;

            char piece[1024];
            int n = llama_token_to_piece(vocab, id, piece, sizeof(piece), 0, true);
            if (n > 0) output.append(piece, (size_t)n);

            batch.n_tokens = 1;
            batch.token[0] = id;
            batch.pos[0] = n_prompt + i;
            batch.n_seq_id[0] = 1;
            batch.seq_id[0][0] = 0;
            batch.logits[0] = 1;
            if (llama_decode(g_ctx, batch) != 0) break;
        }

        llama_sampler_free(sampler);
        llama_batch_free(batch);
        if (output.empty()) output = "مدل پاسخ متنی تولید نکرد؛ دوباره تلاش کن یا وضعیت مدل را بررسی کن.";
        return env->NewStringUTF(output.c_str());
    } catch (const std::bad_alloc &) {
        return env->NewStringUTF("حافظه آزاد دستگاه برای اجرای این مدل کافی نیست. برنامه را ببندید، برنامه‌های دیگر را ببندید و دوباره امتحان کنید.");
    } catch (const std::exception &) {
        return env->NewStringUTF("در اجرای موتور هوش مصنوعی خطای داخلی رخ داد.");
    } catch (...) {
        return env->NewStringUTF("خطای پیش‌بینی‌نشده در موتور هوش مصنوعی رخ داد.");
    }
}

extern "C" JNIEXPORT void JNICALL
Java_ir_myschool_planner_MainActivity_nativeRelease(JNIEnv *, jobject) {
    std::lock_guard<std::mutex> lock(g_mutex);
    release_locked();
}
