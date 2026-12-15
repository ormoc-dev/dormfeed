import { supabase, supabaseConfigured } from './supabase.js';

function ensureClient() {
  if (!supabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Update src/config.js with your project URL and anon key.'
    );
  }
  return supabase;
}

export const ratingsService = {
  async getStats() {
    const client = ensureClient();
    const { data, error } = await client.from('rating_stats').select('*').maybeSingle();
    if (error) throw error;
    return (
      data || {
        total_reviews: 0,
        avg_overall: 0,
        avg_cleanliness: 0,
        avg_safety: 0,
        avg_facilities: 0,
        avg_value: 0,
        five_star: 0,
        four_star: 0,
        three_star: 0,
        two_star: 0,
        one_star: 0,
      }
    );
  },

  async listPublic() {
    const client = ensureClient();
    const { data, error } = await client
      .from('ratings')
      .select(
        `
        id,
        overall,
        cleanliness,
        safety,
        facilities,
        value_for_money,
        comment,
        created_at,
        updated_at,
        user_id,
        profiles (
          full_name,
          avatar_url,
          email
        )
      `
      )
      .eq('is_visible', true)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async listAllForAdmin() {
    const client = ensureClient();
    const { data, error } = await client
      .from('ratings')
      .select(
        `
        id,
        overall,
        cleanliness,
        safety,
        facilities,
        value_for_money,
        comment,
        is_visible,
        created_at,
        updated_at,
        user_id,
        profiles (
          full_name,
          avatar_url,
          email,
          role
        )
      `
      )
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async getMine(userId) {
    const client = ensureClient();
    const { data, error } = await client
      .from('ratings')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw error;
    return data;
  },

  async upsertMine(userId, payload) {
    const client = ensureClient();
    const row = {
      user_id: userId,
      overall: Number(payload.overall),
      cleanliness: payload.cleanliness ? Number(payload.cleanliness) : null,
      safety: payload.safety ? Number(payload.safety) : null,
      facilities: payload.facilities ? Number(payload.facilities) : null,
      value_for_money: payload.value_for_money ? Number(payload.value_for_money) : null,
      comment: (payload.comment || '').trim() || null,
      is_visible: true,
    };

    const { data, error } = await client
      .from('ratings')
      .upsert(row, { onConflict: 'user_id' })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async setVisibility(id, isVisible) {
    const client = ensureClient();
    const { error } = await client
      .from('ratings')
      .update({ is_visible: isVisible })
      .eq('id', id);

    if (error) throw error;
  },

  async remove(id) {
    const client = ensureClient();
    const { error } = await client.from('ratings').delete().eq('id', id);
    if (error) throw error;
  },

  async listProfilesForAdmin() {
    const client = ensureClient();
    const { data, error } = await client
      .from('profiles')
      .select('id, email, full_name, avatar_url, role, created_at')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },
};
