ALTER TABLE "Order" ADD COLUMN "stage" TEXT NOT NULL DEFAULT 'confirmed' CHECK ("stage" IN ('confirmed','transit','delivered'));
