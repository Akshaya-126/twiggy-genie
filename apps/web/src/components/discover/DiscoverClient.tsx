"use client";

import {
  useCallback,
  useEffect,
  useState
} from "react";

import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/components/providers/AuthProvider";
import { useCart } from "@/components/providers/CartProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { api } from "@/services/api";
import type {
  Restaurant,
  RestaurantMenu
} from "@/types/api";

export function DiscoverClient() {
  const { token, user } = useAuth();
  const { add } = useCart();
  const notify = useToast();
  const [restaurants, setRestaurants] = useState<
    Restaurant[]
  >([]);
  const [menu, setMenu] =
    useState<RestaurantMenu | null>(null);
  const [city, setCity] = useState(
    user?.profile?.city ?? "Chennai"
  );
  const [cuisine, setCuisine] = useState("");
  const [budget, setBudget] = useState(
    String(user?.profile?.defaultBudget ?? "")
  );
  const [loading, setLoading] = useState(false);
  const [menuLoading, setMenuLoading] =
    useState(false);

  const search = useCallback(async () => {
    if (!token) return;

    setLoading(true);
    setMenu(null);

    try {
      setRestaurants(
        await api.searchRestaurants(token, {
          city: city || undefined,
          cuisine: cuisine || undefined,
          maxPrice:
            budget ? Number(budget) : undefined
        })
      );
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Unable to search restaurants",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [budget, city, cuisine, notify, token]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void search();
  }, [search]);

  const openMenu = async (
    restaurantId: string
  ) => {
    if (!token) return;

    setMenuLoading(true);

    try {
      setMenu(
        await api.getMenu(token, restaurantId)
      );
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Unable to load menu",
        "error"
      );
    } finally {
      setMenuLoading(false);
    }
  };

  const addDish = async (
    dishId: string
  ) => {
    try {
      await add(dishId, 1);
      notify("Dish added to your cart.");
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Unable to add dish",
        "error"
      );
    }
  };

  return (
    <main className="content-page discover-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Personalised discovery</span>
          <h1>Find something worth craving</h1>
          <p>
            Results are filtered by your saved dietary,
            allergen and budget preferences.
          </p>
        </div>
      </header>

      <form
        className="discovery-filters"
        onSubmit={(event) => {
          event.preventDefault();
          void search();
        }}
      >
        <label className="field">
          <span>City</span>
          <input
            value={city}
            onChange={(event) =>
              setCity(event.target.value)
            }
          />
        </label>
        <label className="field">
          <span>Cuisine</span>
          <input
            value={cuisine}
            onChange={(event) =>
              setCuisine(event.target.value)
            }
            placeholder="South Indian"
          />
        </label>
        <label className="field">
          <span>Budget per dish</span>
          <input
            type="number"
            min="1"
            value={budget}
            onChange={(event) =>
              setBudget(event.target.value)
            }
          />
        </label>
        <button
          type="submit"
          className="button button-primary"
          disabled={loading}
        >
          <Icon name="search" size={18} />
          {loading ? "Searching…" : "Search"}
        </button>
      </form>

      <div className="discover-layout">
        <section className="restaurant-grid">
          {loading
            ? Array.from({ length: 4 }).map(
                (_, index) => (
                  <div
                    key={index}
                    className="restaurant-card skeleton-card"
                  >
                    <span className="skeleton" />
                    <span className="skeleton" />
                  </div>
                )
              )
            : restaurants.map((restaurant) => (
                <article
                  key={restaurant.id}
                  className="restaurant-card"
                >
                  <div
                    className={`restaurant-visual cuisine-${restaurant.cuisine.toLowerCase().replace(/\s+/g, "-")}`}
                  >
                    <span>
                      {restaurant.cuisine.slice(0, 1)}
                    </span>
                    <span className="open-badge">
                      Open
                    </span>
                  </div>
                  <div className="restaurant-card-body">
                    <span className="eyebrow">
                      {restaurant.cuisine}
                    </span>
                    <h2>{restaurant.name}</h2>
                    <div className="restaurant-meta">
                      <span>
                        <Icon name="spark" size={15} />
                        {restaurant.rating.toFixed(1)}
                      </span>
                      {restaurant.estimatedEtaMinutes && (
                        <span>
                          <Icon name="clock" size={15} />
                          {restaurant.estimatedEtaMinutes} min
                        </span>
                      )}
                    </div>
                    <p>
                      {restaurant.compatibleDishCount} safe
                      dishes available
                    </p>
                    <button
                      className="button button-secondary"
                      onClick={() =>
                        void openMenu(restaurant.id)
                      }
                    >
                      View menu
                      <Icon name="chevron" size={16} />
                    </button>
                  </div>
                </article>
              ))}

          {!loading && restaurants.length === 0 && (
            <div className="empty-state">
              <Icon name="search" size={26} />
              <h2>No matching restaurants</h2>
              <p>
                Try a different city, cuisine or budget.
              </p>
            </div>
          )}
        </section>

        {menuLoading && (
          <aside className="menu-panel">
            <span className="skeleton" />
            <span className="skeleton" />
          </aside>
        )}

        {menu && !menuLoading && (
          <aside className="menu-panel">
            <header>
              <span className="eyebrow">
                {menu.cuisine}
              </span>
              <h2>{menu.name}</h2>
              <p>
                {menu.isOpen
                  ? "Currently open"
                  : "Currently closed"}
              </p>
            </header>

            <div className="dish-list">
              {menu.dishes.map((dish) => (
                <article
                  key={dish.id}
                  className="dish-card"
                >
                  <div className="dish-top">
                    <div>
                      <span className="dish-type">
                        {dish.vegType === "VEG"
                          ? "Vegetarian"
                          : dish.vegType === "EGG"
                            ? "Egg"
                            : "Non-vegetarian"}
                      </span>
                      {dish.jainFriendly && (
                        <span className="jain-badge">
                          Jain-friendly
                        </span>
                      )}
                    </div>
                    <strong>₹{dish.price.toFixed(2)}</strong>
                  </div>
                  <h3>{dish.name}</h3>
                  <p>
                    Spice level {dish.spiceLevel} ·
                    Prep {dish.prepMinutes} min
                  </p>
                  <div className="allergen-note">
                    <Icon name="alert" size={15} />
                    {dish.allergenInfoVerified
                      ? dish.allergens?.join(", ") ??
                        "No declared allergens"
                      : "Allergen information unverified"}
                  </div>
                  <button
                    className="button button-secondary"
                    onClick={() =>
                      void addDish(dish.id)
                    }
                  >
                    <Icon name="plus" size={16} />
                    Add to cart
                  </button>
                </article>
              ))}
            </div>
          </aside>
        )}
      </div>
    </main>
  );
}
