-- AlterTable
ALTER TABLE "Bill" ADD COLUMN     "groupId" TEXT;

-- CreateTable
CREATE TABLE "BalanceGroup" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BalanceGroup_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "Bill" ADD CONSTRAINT "Bill_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "BalanceGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;

