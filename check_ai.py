"""
Checks the AI assistant setup and tells you in plain words what is wrong.
Run it in the project folder:   python check_ai.py
It tests every AI service that has a key in .env, in the same order the website uses.
"""
import server  # also reads the .env file
import os

HINTS = {0: "Could not reach the service: check your internet, VPN, proxy or firewall (or it was too slow).",
         400: "The request or key was rejected: copy the key again from the provider's website.",
         401: "The key was rejected: copy it again (no spaces or quotes in .env).",
         402: "No credit left on this account.",
         403: "Not allowed: the key may be restricted, or the service may not be available in your country.",
         404: "Model not found: check the model name in .env (or remove it to use the default).",
         429: "Free quota used up: wait a few minutes.",
         500: "The service had a temporary problem. Try again in a few minutes.",
         503: "The service is very busy right now. Try again in a few minutes."}


def say(text=""):
    print(text, flush=True)


providers = server.bot_providers()
say("AI services found in .env: " + (", ".join(server.BOT_PROVIDERS[p][2] for p in providers) or "none"))
if not providers:
    say("The chat will use the built-in FAQ only. For full answers, add a free key, for example:")
    say("   GROQ_API_KEY=...   (free at console.groq.com)")
    say("See .env.example for all options.")
    raise SystemExit(0)

working = []
for name in providers:
    env, call, label = server.BOT_PROVIDERS[name]
    key = os.environ.get(env, "").strip()
    say(f"\n{label}: key found ({len(key)} characters). Sending a test question ...")
    if " " in key or '"' in key or "'" in key:
        say("   Warning: the key contains spaces or quotes. Remove them in .env.")
    try:
        answer = call(key, "Answer in one short sentence.", [{"role": "user", "content": "What is studying abroad?"}])
        say("   OK. It answered: " + answer[:160])
        working.append(label)
    except server.BotError as e:
        say(f"   FAILED (code {e.code}): {str(e.detail)[:200]}")
        if "1010" in str(e.detail):
            say("   Blocked by Cloudflare because of the program's signature (not your key). Use the latest server.py.")
        else:
            say("   " + HINTS.get(e.code, "Unknown problem. Send this text to the developer."))

say("\nSummary: " + (("working: " + ", ".join(working) + ". Restart server.py and try the chat.") if working
                     else "no AI service works right now. The chat will still answer basic questions from the built-in FAQ."))
