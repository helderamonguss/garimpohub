-- CreateTable
CREATE TABLE "StoredImage" (
    "id" TEXT NOT NULL,
    "filename" VARCHAR(120) NOT NULL,
    "data" BYTEA NOT NULL,
    "mimeType" VARCHAR(40) NOT NULL DEFAULT 'image/webp',
    "byteSize" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoredImage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StoredImage_filename_key" ON "StoredImage"("filename");

-- CreateIndex
CREATE INDEX "StoredImage_createdAt_idx" ON "StoredImage"("createdAt");
