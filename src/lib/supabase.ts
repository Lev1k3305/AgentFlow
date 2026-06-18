import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function saveSession(data: {
  task: string; subtasks: string[]; code: string;
  review: object; band_chat_id?: string; band_chat_url?: string;
}) {
  await supabase.from("sessions").insert(data);
}