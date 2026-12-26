"use client";

import { useEffect, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { api } from "@/services/api";
import type {
  DietPreference,
  UserProfile
} from "@/types/api";

export function ProfileClient() {
  const { token } = useAuth();
  const notify = useToast();
  const [profile, setProfile] =
    useState<UserProfile | null>(null);
  const [diet, setDiet] =
    useState<DietPreference>("VEG");
  const [allergens, setAllergens] =
    useState("");
  const [city, setCity] = useState("");
  const [budget, setBudget] = useState("500");
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!token) return;

    void api.getProfile(token).then((result) => {
      const nextProfile = result.profile;

      if (nextProfile) {
        setProfile(nextProfile);
        setDiet(nextProfile.diet);
        setAllergens(
          nextProfile.allergens.join(", ")
        );
        setCity(nextProfile.city);
        setBudget(
          String(nextProfile.defaultBudget ?? 500)
        );
        setAddress(nextProfile.address ?? "");
      }

      setLoading(false);
    }).catch((error) => {
      notify(
        error instanceof Error
          ? error.message
          : "Unable to load profile",
        "error"
      );
      setLoading(false);
    });
  }, [notify, token]);

  const save = async (
    event: React.FormEvent
  ) => {
    event.preventDefault();

    if (!token) return;

    setSaving(true);

    try {
      const updated = await api.updateProfile(
        token,
        {
          diet,
          allergens: allergens
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
          city,
          budget: Number(budget),
          address: address || undefined
        }
      );
      setProfile(updated);
      notify("Food preferences saved.");
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Unable to save preferences",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="content-page profile-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Your safety profile</span>
          <h1>Food preferences</h1>
          <p>
            Genie uses these preferences, but the backend
            always performs the final safety checks.
          </p>
        </div>
      </header>

      {loading ? (
        <div className="profile-skeleton">
          <span className="skeleton" />
          <span className="skeleton" />
        </div>
      ) : (
        <form
          className="profile-form"
          onSubmit={save}
        >
          <section className="preference-card">
            <div className="preference-heading">
              <span>
                <Icon name="leaf" />
              </span>
              <div>
                <h2>Dietary preference</h2>
                <p>
                  Choose the diet the backend should enforce.
                </p>
              </div>
            </div>

            <div className="diet-options">
              {[
                ["VEG", "Vegetarian"],
                ["NON_VEG", "Non-vegetarian"],
                ["EGGETARIAN", "Eggetarian"],
                ["JAIN", "Jain"]
              ].map(([value, label]) => (
                <label
                  key={value}
                  className={
                    diet === value
                      ? "diet-option diet-option-selected"
                      : "diet-option"
                  }
                >
                  <input
                    type="radio"
                    name="diet"
                    value={value}
                    checked={diet === value}
                    onChange={() =>
                      setDiet(
                        value as DietPreference
                      )
                    }
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </section>

          <section className="preference-card">
            <div className="preference-heading">
              <span>
                <Icon name="alert" />
              </span>
              <div>
                <h2>Allergen awareness</h2>
                <p>
                  Unknown allergen information is never treated
                  as allergen-free.
                </p>
              </div>
            </div>

            <label className="field">
              <span>Declared allergens</span>
              <input
                value={allergens}
                onChange={(event) =>
                  setAllergens(event.target.value)
                }
                placeholder="Peanut, Dairy, Gluten"
              />
              <small>
                The current dataset has no source-backed
                allergen verification. Users with declared
                allergens will not receive unsafe dishes.
              </small>
            </label>
          </section>

          <section className="preference-card">
            <div className="preference-heading">
              <span>
                <Icon name="profile" />
              </span>
              <div>
                <h2>Location and budget</h2>
                <p>
                  These values help personalise discovery.
                </p>
              </div>
            </div>

            <div className="field-grid">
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
              <span>Delivery address</span>
              <textarea
                value={address}
                onChange={(event) =>
                  setAddress(event.target.value)
                }
                rows={3}
              />
            </label>
          </section>

          <button
            type="submit"
            className="button button-primary"
            disabled={saving}
          >
            {saving
              ? "Saving…"
              : "Save preferences"}
          </button>

          {profile && (
            <p className="profile-footnote">
              Last loaded profile: {profile.city}
            </p>
          )}
        </form>
      )}
    </main>
  );
}
