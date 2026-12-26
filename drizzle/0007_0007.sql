ALTER TABLE "categories" ADD COLUMN "isdeleted" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "machines" ADD COLUMN "isdeleted" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "tasklog" ADD COLUMN "isdeleted" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "tasklog" ADD COLUMN "remarks" varchar(500);--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "isdeleted" boolean DEFAULT false NOT NULL;