ALTER TABLE "tasklog" ADD COLUMN "taskdatetype" "task_date_type";--> statement-breakpoint
ALTER TABLE "tasklog" ADD COLUMN "taskdatevalue" integer;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "completed_date" date NOT NULL;