ALTER TABLE "inquiries" ADD COLUMN "spam_reason" varchar(100);--> statement-breakpoint
ALTER TABLE "inquiries" ADD COLUMN "notified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "inquiries" ADD COLUMN "notify_error" varchar(500);--> statement-breakpoint
CREATE INDEX "inquiries_ip_time_idx" ON "inquiries" USING btree ("ip_hash","created_at");--> statement-breakpoint
CREATE INDEX "inquiries_email_time_idx" ON "inquiries" USING btree ("email","created_at");