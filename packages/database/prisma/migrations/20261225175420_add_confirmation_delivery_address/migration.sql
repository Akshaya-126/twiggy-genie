/*
  Warnings:

  - Added the required column `deliveryAddress` to the `OrderConfirmation` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "OrderConfirmation" ADD COLUMN     "deliveryAddress" TEXT NOT NULL;
