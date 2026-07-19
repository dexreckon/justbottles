-- AlterEnum
ALTER TYPE "ExpenseCategory" ADD VALUE 'SHIPPING';

-- DropForeignKey
ALTER TABLE "RawMaterialAllocation" DROP CONSTRAINT "RawMaterialAllocation_productId_fkey";

-- AlterTable
ALTER TABLE "Bill" ADD COLUMN     "discountAmount" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "RawMaterialPurchase" ADD COLUMN     "description" TEXT;

-- DropTable
DROP TABLE "RawMaterialAllocation";

