-- The imported dataset does not contain a reliable allergen verification source.
-- Keep every imported dish unverified until source-backed verification is available.
UPDATE "Dish"
SET "allergenInfoVerified" = false;
