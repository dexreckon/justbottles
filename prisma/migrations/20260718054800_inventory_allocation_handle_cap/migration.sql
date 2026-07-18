-- DropForeignKey
ALTER TABLE "RawMaterialPurchase" DROP CONSTRAINT "RawMaterialPurchase_productId_fkey";

-- AlterTable
ALTER TABLE "BillItem" ADD COLUMN     "handleCapPrice" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "hasHandleCap" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Product" DROP COLUMN "costAutoSync",
ADD COLUMN     "supportsHandleCap" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "RawMaterialPurchase" ADD COLUMN     "size" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "type" TEXT NOT NULL DEFAULT '',
ALTER COLUMN "productId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "RawMaterialAllocation" (
    "id" TEXT NOT NULL,
    "size" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RawMaterialAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HandleCapPurchase" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "unitCost" DOUBLE PRECISION NOT NULL,
    "totalCost" DOUBLE PRECISION NOT NULL,
    "purchaseDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HandleCapPurchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HandleCapSettings" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "addOnPrice" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HandleCapSettings_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "RawMaterialPurchase" ADD CONSTRAINT "RawMaterialPurchase_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RawMaterialAllocation" ADD CONSTRAINT "RawMaterialAllocation_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HandleCapPurchase" ADD CONSTRAINT "HandleCapPurchase_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

