-- CreateTable
CREATE TABLE "Direction" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "center" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "Product" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "saleOne" TEXT NOT NULL,
    "saleFew" TEXT NOT NULL,
    "saleMany" TEXT NOT NULL,
    "piecesPerUnit" INTEGER NOT NULL,
    "pieceOne" TEXT,
    "pieceFew" TEXT,
    "pieceMany" TEXT,
    "weightGrams" INTEGER NOT NULL,
    "volumeCm3" INTEGER NOT NULL,
    "priceKopecks" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true
);

-- CreateTable
CREATE TABLE "Flight" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "directionId" INTEGER NOT NULL,
    "departsAt" DATETIME NOT NULL,
    "capacityGrams" INTEGER NOT NULL,
    "capacityCm3" INTEGER NOT NULL,
    "reservedGrams" INTEGER NOT NULL DEFAULT 0,
    "reservedCm3" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Flight_directionId_fkey" FOREIGN KEY ("directionId") REFERENCES "Direction" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Flight_reserved_fits" CHECK (
        "capacityGrams" > 0
        AND "capacityCm3" > 0
        AND "reservedGrams" >= 0
        AND "reservedCm3" >= 0
        AND "reservedGrams" <= "capacityGrams"
        AND "reservedCm3" <= "capacityCm3"
    )
);

-- CreateTable
CREATE TABLE "Order" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "publicNumber" TEXT NOT NULL,
    "directionId" INTEGER NOT NULL,
    "flightId" INTEGER,
    "customerName" TEXT NOT NULL,
    "customerContact" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "goodsKopecks" INTEGER NOT NULL,
    "deliveryKopecks" INTEGER NOT NULL,
    "totalKopecks" INTEGER NOT NULL,
    "weightGrams" INTEGER NOT NULL,
    "volumeCm3" INTEGER NOT NULL,
    "isSeedHold" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelledAt" DATETIME,
    CONSTRAINT "Order_status_known" CHECK ("status" IN ('confirmed', 'cancelled')),
    CONSTRAINT "Order_directionId_fkey" FOREIGN KEY ("directionId") REFERENCES "Direction" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Order_flightId_fkey" FOREIGN KEY ("flightId") REFERENCES "Flight" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "OrderLine" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "orderId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "productId" INTEGER,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitWeightGrams" INTEGER NOT NULL,
    "unitVolumeCm3" INTEGER NOT NULL,
    "unitPriceKopecks" INTEGER NOT NULL,
    "piecesPerUnit" INTEGER,
    "pieceOne" TEXT,
    "pieceFew" TEXT,
    "pieceMany" TEXT,
    "saleOne" TEXT NOT NULL,
    "saleFew" TEXT NOT NULL,
    "saleMany" TEXT NOT NULL,
    CONSTRAINT "OrderLine_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "User" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "login" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" INTEGER NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Counter" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "value" INTEGER NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Direction_slug_key" ON "Direction"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Product_slug_key" ON "Product"("slug");

-- CreateIndex
CREATE INDEX "Flight_directionId_departsAt_idx" ON "Flight"("directionId", "departsAt");

-- CreateIndex
CREATE UNIQUE INDEX "Order_publicNumber_key" ON "Order"("publicNumber");

-- CreateIndex
CREATE INDEX "Order_flightId_idx" ON "Order"("flightId");

-- CreateIndex
CREATE INDEX "Order_status_idx" ON "Order"("status");

-- CreateIndex
CREATE UNIQUE INDEX "User_login_key" ON "User"("login");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- Номера заявок заказчиков начинаются с SG-10001. SG-HOLD занят учебным грузом.
INSERT INTO "Counter" ("id", "value") VALUES ('order', 10000);

