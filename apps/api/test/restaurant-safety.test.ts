import assert from "node:assert/strict";
import test from "node:test";

import {
  isDishAllowed,
  normalizeCity,
  type Profile
} from "../src/services/restaurant.service.js";

const profile = (
  diet: Profile["diet"],
  allergens: string[] = []
): Profile => ({
  diet,
  allergens,
  city: "Chennai",
  latitude: null,
  longitude: null
});

const dish = (
  vegType: string,
  options: {
    jainFriendly?: boolean;
    allergens?: string[];
    allergenInfoVerified?: boolean;
  } = {}
) => ({
  vegType,
  jainFriendly: options.jainFriendly ?? false,
  allergens: options.allergens ?? [],
  allergenInfoVerified:
    options.allergenInfoVerified ?? false
});

test("VEG users reject egg and non-vegetarian dishes", () => {
  const vegProfile = profile("VEG");

  assert.equal(
    isDishAllowed(dish("VEG"), vegProfile),
    true
  );
  assert.equal(
    isDishAllowed(dish("EGG"), vegProfile),
    false
  );
  assert.equal(
    isDishAllowed(dish("NON_VEG"), vegProfile),
    false
  );
});

test("EGGETARIAN users reject non-vegetarian dishes", () => {
  const eggProfile = profile("EGGETARIAN");

  assert.equal(
    isDishAllowed(dish("VEG"), eggProfile),
    true
  );
  assert.equal(
    isDishAllowed(dish("EGG"), eggProfile),
    true
  );
  assert.equal(
    isDishAllowed(dish("NON_VEG"), eggProfile),
    false
  );
});

test("NON_VEG users may receive every dietary category", () => {
  const nonVegProfile = profile("NON_VEG");

  assert.equal(
    isDishAllowed(dish("VEG"), nonVegProfile),
    true
  );
  assert.equal(
    isDishAllowed(dish("EGG"), nonVegProfile),
    true
  );
  assert.equal(
    isDishAllowed(dish("NON_VEG"), nonVegProfile),
    true
  );
});

test("JAIN users require explicitly Jain-friendly vegetarian dishes", () => {
  const jainProfile = profile("JAIN");

  assert.equal(
    isDishAllowed(
      dish("VEG", { jainFriendly: true }),
      jainProfile
    ),
    true
  );
  assert.equal(
    isDishAllowed(
      dish("VEG", { jainFriendly: false }),
      jainProfile
    ),
    false
  );
  assert.equal(
    isDishAllowed(
      dish("EGG", { jainFriendly: true }),
      jainProfile
    ),
    false
  );
});

test("declared allergens reject verified and unverified unsafe dishes", () => {
  const peanutProfile = profile("VEG", ["Peanut"]);

  assert.equal(
    isDishAllowed(
      dish("VEG", {
        allergens: ["peanut"],
        allergenInfoVerified: true
      }),
      peanutProfile
    ),
    false
  );

  assert.equal(
    isDishAllowed(
      dish("VEG", {
        allergens: ["peanut"],
        allergenInfoVerified: false
      }),
      peanutProfile
    ),
    false
  );
});

test("empty allergen arrays are not treated as allergen-free", () => {
  const dairyProfile = profile("VEG", ["Dairy"]);

  assert.equal(
    isDishAllowed(
      dish("VEG", {
        allergens: [],
        allergenInfoVerified: true
      }),
      dairyProfile
    ),
    false
  );
});

test("Bangalore and Bengaluru use the same dataset city", () => {
  assert.equal(
    normalizeCity("Bangalore"),
    "Bengaluru"
  );
  assert.equal(
    normalizeCity("Bengaluru"),
    "Bengaluru"
  );
  assert.equal(
    normalizeCity("Chennai"),
    "Chennai"
  );
  assert.equal(
    normalizeCity("chennai"),
    "Chennai"
  );
});
