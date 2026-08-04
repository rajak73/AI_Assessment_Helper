-- CreateTable
CREATE TABLE "TenantSettings" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "reminder24h" BOOLEAN NOT NULL DEFAULT true,
    "reminder1h" BOOLEAN NOT NULL DEFAULT true,
    "reminder5min" BOOLEAN NOT NULL DEFAULT true,
    "escalationNotify" BOOLEAN NOT NULL DEFAULT true,
    "recordingConsentMode" TEXT NOT NULL DEFAULT 'required_every_session',
    "dataRegion" TEXT NOT NULL DEFAULT 'India (Mumbai)',
    "recordingRetentionDays" INTEGER NOT NULL DEFAULT 180,
    "waitingRoomBaseMinutes" INTEGER NOT NULL DEFAULT 5,
    "waitingRoomExtensionMinutes" INTEGER NOT NULL DEFAULT 2,
    "lowTurnoutThresholdPct" INTEGER NOT NULL DEFAULT 10,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TenantSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TenantSettings_tenantId_key" ON "TenantSettings"("tenantId");

-- AddForeignKey
ALTER TABLE "TenantSettings" ADD CONSTRAINT "TenantSettings_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
