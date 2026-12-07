CREATE TABLE "CollegeDirectorySnapshot" (
    "sourceYear" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CollegeDirectorySnapshot_pkey" PRIMARY KEY ("sourceYear", "sha256")
);
