import { prisma } from "database";

export type Profile = {
  diet: "VEG" | "NON_VEG" | "JAIN" | "EGGETARIAN";
  allergens: string[];
  city: string;
  latitude: number | null;
  longitude: number | null;
};

export function normalizeCity(city: string): string {
  const normalized = city.trim().toLowerCase();

  if (
    normalized === "bangalore" ||
    normalized === "bengaluru"
  ) {
    return "Bengaluru";
  }

  if (normalized === "chennai") {
    return "Chennai";
  }

  return city.trim();
}

export function isDishAllowed(dish: {
  vegType: string;
  jainFriendly: boolean;
  allergens: string[];
  allergenInfoVerified: boolean;
}, profile: Profile) {
  if (profile.diet === "VEG" && dish.vegType !== "VEG") {
    return false;
  }

  if (
    profile.diet === "EGGETARIAN" &&
    dish.vegType === "NON_VEG"
  ) {
    return false;
  }

  if (
    profile.diet === "JAIN" &&
    (dish.vegType !== "VEG" || !dish.jainFriendly)
  ) {
    return false;
  }

  if (profile.allergens.length > 0) {
    if (
      !dish.allergenInfoVerified ||
      dish.allergens.length === 0
    ) {
      return false;
    }

    const dishAllergens = dish.allergens.map((a) => a.toLowerCase());

    if (
      profile.allergens.some((allergen) =>
        dishAllergens.includes(allergen.toLowerCase())
      )
    ) {
      return false;
    }
  }

  return true;
}

function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
) {
  const toRadians = (degrees: number) => degrees * (Math.PI / 180);

  const earthRadiusKm = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) ** 2;

  return 2 * earthRadiusKm * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function searchRestaurants(
  profile: Profile,
  filters: {
    city?: string;
    cuisine?: string;
    minRating?: number;
    maxPrice?: number;
    maxDistance?: number;
  }
) {
  const restaurants = await prisma.restaurant.findMany({
    where: {
      city: normalizeCity(
        filters.city || profile.city
      ),
      isOpen: true,
      ...(filters.cuisine
        ? {
            cuisine: {
              contains: filters.cuisine,
              mode: "insensitive" as const
            }
          }
        : {}),
      ...(filters.minRating !== undefined
        ? { rating: { gte: filters.minRating } }
        : {})
    },
    include: {
      dishes: true
    },
    orderBy: {
      rating: "desc"
    }
  });

  return restaurants
    .map((restaurant) => {
      const compatibleDishes = restaurant.dishes.filter((dish) => {
        const price = Number(dish.price);

        return (
          isDishAllowed(dish, profile) &&
          (filters.maxPrice === undefined || price <= filters.maxPrice)
        );
      });

      let distanceKm: number | null = null;
      let estimatedEtaMinutes: number | null = null;

      if (
        profile.latitude !== null &&
        profile.longitude !== null
      ) {
        distanceKm = calculateDistanceKm(
          profile.latitude,
          profile.longitude,
          restaurant.latitude,
          restaurant.longitude
        );

        // Approximate travel time at 20 km/h.
        const travelMinutes = Math.ceil((distanceKm / 20) * 60);

        const shortestPrepTime = compatibleDishes.length
          ? Math.min(...compatibleDishes.map((dish) => dish.prepMinutes))
          : 0;

        estimatedEtaMinutes = shortestPrepTime + travelMinutes;
      }

      return {
        id: restaurant.id,
        name: restaurant.name,
        city: restaurant.city,
        cuisine: restaurant.cuisine,
        rating: restaurant.rating,
        priceBand: restaurant.priceBand,
        distanceKm:
          distanceKm === null ? null : Number(distanceKm.toFixed(2)),
        estimatedEtaMinutes,
        compatibleDishCount: compatibleDishes.length,
        dishes: compatibleDishes.slice(0, 5).map((dish) => ({
          id: dish.id,
          name: dish.name,
          vegType: dish.vegType,
          jainFriendly: dish.jainFriendly,
          price: Number(dish.price),
          rating: dish.rating,
          spiceLevel: dish.spiceLevel
        }))
      };
    })
    .filter((restaurant) => restaurant.compatibleDishCount > 0)
    .filter(
      (restaurant) =>
        filters.maxDistance === undefined ||
        restaurant.distanceKm === null ||
        restaurant.distanceKm <= filters.maxDistance
    );
}

export async function getSafeRestaurantMenu(
  restaurantId: string,
  profile: Profile
) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    include: {
      dishes: {
        orderBy: { rating: "desc" }
      }
    }
  });

  if (!restaurant) return null;

  return {
    id: restaurant.id,
    name: restaurant.name,
    city: restaurant.city,
    cuisine: restaurant.cuisine,
    rating: restaurant.rating,
    isOpen: restaurant.isOpen,
    dishes: restaurant.dishes
      .filter((dish) => isDishAllowed(dish, profile))
      .map((dish) => ({
        id: dish.id,
        name: dish.name,
        vegType: dish.vegType,
        jainFriendly: dish.jainFriendly,
        spiceLevel: dish.spiceLevel,
        allergens: dish.allergenInfoVerified ? dish.allergens : null,
        allergenInfoVerified: dish.allergenInfoVerified,
        price: Number(dish.price),
        prepMinutes: dish.prepMinutes,
        rating: dish.rating
      }))
  };
}