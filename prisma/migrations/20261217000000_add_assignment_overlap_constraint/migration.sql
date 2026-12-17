CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Assignment"
ADD CONSTRAINT "Assignment_no_overlap"
EXCLUDE USING gist (
  "technicianId" WITH =,
  tsrange("scheduledStart", "scheduledEnd") WITH &&
) WHERE ("isActive");