
import { PrismaClient, VegType } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";

const prisma = new PrismaClient();

interface RestaurantRecord {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

interface DishRecord {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

function mapVegType(value: DishRecord["veg_type"]): VegType {
  const mapping: Record<DishRecord["veg_type"], VegType> = {
    veg: VegType.VEG,
    egg: VegType.EGG,
    nonveg: VegType.NON_VEG,
  };

  return mapping[value];
}

async function main() {
  const datasetPath = path.resolve(process.cwd(), "../../dataset");

  const restaurants: RestaurantRecord[] = JSON.parse(
    fs.readFileSync(path.join(datasetPath, "restaurants.json"), "utf8")
  );

  const dishes: DishRecord[] = JSON.parse(
    fs.readFileSync(path.join(datasetPath, "dishes.json"), "utf8")
  );

  console.log(`Found ${restaurants.length} restaurants`);
  console.log(`Found ${dishes.length} dishes`);

  if (restaurants.length !== 120 || dishes.length !== 3000) {
    throw new Error("Unexpected dataset record counts.");
  }

  const restaurantIds = new Set(restaurants.map((r) => r.id));

  for (const dish of dishes) {
    if (!restaurantIds.has(dish.restaurant_id)) {
      throw new Error(
        `Dish ${dish.id} references missing restaurant ${dish.restaurant_id}`
      );
    }
  }

  console.log("Dataset relationships validated.");

  // Import restaurants in one batch.
  await prisma.restaurant.createMany({
    data: restaurants.map((restaurant) => ({
      id: restaurant.id,
      name: restaurant.name,
      city: restaurant.city,
      cuisine: restaurant.cuisine,
      description: restaurant.description,
      latitude: restaurant.lat,
      longitude: restaurant.lng,
      rating: restaurant.rating,
      openHours: restaurant.open_hours,
      isOpen: restaurant.is_open,
      priceBand: restaurant.price_band,
    })),
    skipDuplicates: true,
  });

  console.log("Restaurants imported.");

  // Import dishes in batches of 500.
  const batchSize = 500;

  for (let i = 0; i < dishes.length; i += batchSize) {
    const batch = dishes.slice(i, i + batchSize);

    await prisma.dish.createMany({
      data: batch.map((dish) => ({
        id: dish.id,
        restaurantId: dish.restaurant_id,
        name: dish.name,
        vegType: mapVegType(dish.veg_type),
        jainFriendly: dish.jain_friendly,
        spiceLevel: dish.spice_level,
        allergens: dish.allergens,
        allergenInfoVerified: Array.isArray(dish.allergens) && dish.allergens.length > 0,
        price: dish.price,
        prepMinutes: dish.prep_minutes,
        rating: dish.rating,
      })),
      skipDuplicates: true,
    });

    console.log(
      `Imported dishes: ${Math.min(i + batchSize, dishes.length)}/${dishes.length}`
    );
  }

  const restaurantCount = await prisma.restaurant.count();
  const dishCount = await prisma.dish.count();

  console.log("\nDatabase verification:");
  console.log(`Restaurants: ${restaurantCount}`);
  console.log(`Dishes: ${dishCount}`);

  if (restaurantCount !== 120 || dishCount !== 3000) {
    throw new Error("Database record verification failed.");
  }

  console.log("\nTwiggy dataset seeding completed successfully!");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
