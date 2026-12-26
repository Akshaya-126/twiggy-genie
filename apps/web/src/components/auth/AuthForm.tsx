"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Logo } from "@/components/ui/Logo";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";

export function AuthForm({
  mode
}: {
  mode: "login" | "register";
}) {
  const router = useRouter();
  const { login, signup } = useAuth();
  const notify = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [diet, setDiet] = useState<
    "veg" | "nonveg" | "jain" | "eggetarian"
  >("veg");
  const [allergens, setAllergens] = useState("");
  const [city, setCity] = useState("Chennai");
  const [budget, setBudget] = useState("500");
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (
    event: React.FormEvent
  ) => {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await signup({
          email,
          password,
          diet,
          allergens: allergens
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
          city,
          budget: Number(budget),
          address: address || undefined
        });
      }

      notify(
        mode === "login"
          ? "Welcome back."
          : "Your Twiggy Genie account is ready."
      );
      router.replace("/dashboard");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to continue"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-story">
        <Logo />
        <div className="auth-story-content">
          <span className="eyebrow">Your personal food concierge</span>
          <h1>
            Great food starts with a conversation.
          </h1>
          <p>
            Discover trusted recommendations, keep your
            preferences safe and order through one calm,
            intelligent experience.
          </p>
          <div className="auth-proof">
            <span>
              <strong>1</strong>
              Conversation-first discovery
            </span>
            <span>
              <strong>2</strong>
              Backend-verified safety
            </span>
            <span>
              <strong>3</strong>
              Explicit checkout confirmation
            </span>
          </div>
        </div>
      </section>

      <section className="auth-form-panel">
        <div className="auth-form-wrap">
          <span className="eyebrow">
            {mode === "login"
              ? "Welcome back"
              : "Create your account"}
          </span>
          <h2>
            {mode === "login"
              ? "Sign in to Genie"
              : "Meet your food concierge"}
          </h2>
          <p>
            {mode === "login"
              ? "Continue your conversations, cart and orders."
              : "Set your preferences once. Genie keeps them safe."}
          </p>

          <form onSubmit={submit}>
            <label className="field">
              <span>Email address</span>
              <input
                type="email"
                value={email}
                onChange={(event) =>
                  setEmail(event.target.value)
                }
                required
                autoComplete="email"
              />
            </label>

            <label className="field">
              <span>Password</span>
              <input
                type="password"
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                required
                minLength={mode === "register" ? 8 : 1}
                autoComplete={
                  mode === "login"
                    ? "current-password"
                    : "new-password"
                }
              />
            </label>

            {mode === "register" && (
              <>
                <div className="field-grid">
                  <label className="field">
                    <span>Diet preference</span>
                    <select
                      value={diet}
                      onChange={(event) =>
                        setDiet(
                          event.target.value as typeof diet
                        )
                      }
                    >
                      <option value="veg">Vegetarian</option>
                      <option value="nonveg">Non-vegetarian</option>
                      <option value="eggetarian">Eggetarian</option>
                      <option value="jain">Jain</option>
                    </select>
                  </label>

                  <label className="field">
                    <span>Food budget</span>
                    <input
                      type="number"
                      min="1"
                      value={budget}
                      onChange={(event) =>
                        setBudget(event.target.value)
                      }
                      required
                    />
                  </label>
                </div>

                <label className="field">
                  <span>Preferred city</span>
                  <input
                    value={city}
                    onChange={(event) =>
                      setCity(event.target.value)
                    }
                    required
                  />
                </label>

                <label className="field">
                  <span>
                    Allergens, separated by commas
                  </span>
                  <input
                    value={allergens}
                    onChange={(event) =>
                      setAllergens(event.target.value)
                    }
                    placeholder="Peanut, Dairy"
                  />
                  <small>
                    Unverified allergen information is never
                    treated as safe.
                  </small>
                </label>

                <label className="field">
                  <span>Delivery address</span>
                  <textarea
                    value={address}
                    onChange={(event) =>
                      setAddress(event.target.value)
                    }
                    rows={2}
                  />
                </label>
              </>
            )}

            {error && (
              <div className="form-error">{error}</div>
            )}

            <button
              type="submit"
              className="button button-primary button-full"
              disabled={loading}
            >
              {loading
                ? "Please wait…"
                : mode === "login"
                  ? "Sign in"
                  : "Create account"}
            </button>
          </form>

          <p className="auth-switch">
            {mode === "login"
              ? "New to Twiggy Genie?"
              : "Already have an account?"}{" "}
            <Link
              href={
                mode === "login"
                  ? "/register"
                  : "/login"
              }
            >
              {mode === "login"
                ? "Create account"
                : "Sign in"}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
