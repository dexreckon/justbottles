-- AlterTable
ALTER TABLE "HandleCapPurchase" ADD COLUMN     "amountPaid" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "balanceDue" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'UNPAID',
ADD COLUMN     "shippingCost" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "HandleCapPayment" (
    "id" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,

    CONSTRAINT "HandleCapPayment_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "HandleCapPayment" ADD CONSTRAINT "HandleCapPayment_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "HandleCapPurchase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

