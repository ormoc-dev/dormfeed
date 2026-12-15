import { supabase, supabaseConfigured } from './supabase.js';

async function ensureProfile(client, userId) {
  const { error: rpcError } = await client.rpc('ensure_profile');
  if (!rpcError) return;

  const { data } = await client.auth.getUser();
  const user = data?.user;
  if (!user || user.id !== userId) {
    throw new Error('Sign in with Google before submitting a rating.');
  }

  const { error } = await client.from('profiles').upsert(
    {
      id: user.id,
      email: user.email ?? null,
      full_name: user.user_metadata?.full_name || user.user_metadata?.name || null,
      avatar_url: user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
    },
    { onConflict: 'id' }
  );

  if (error) {
    throw new Error(
      'Your Google account has no profile row yet. In the Supabase SQL Editor, run supabase/profiles.sql, then submit the rating again.'
    );
  }
}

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
        profiles!ratings_user_id_profiles_fkey (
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
        profiles!ratings_user_id_profiles_fkey (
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
    await ensureProfile(client, userId);
    const row = {
      user_id: userId,
      overall: Number(payload.overall),
      cleanliness: payload.cleanliness ? Number(payload.cleanliness) : null,
      safety: payload.safety ? Number(payload.safety) : null,
      facilities: payload.facilities ? Number(payload.facilities) : null,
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

  async listReactions() {
    const client = ensureClient();
    const { data, error } = await client
      .from('review_reactions')
      .select('rating_id, user_id, reaction');

    if (error) throw error;
    return data || [];
  },

  async setReaction(ratingId, userId, reaction) {
    const client = ensureClient();
    const { data: existing, error: readError } = await client
      .from('review_reactions')
      .select('reaction')
      .eq('rating_id', ratingId)
      .eq('user_id', userId)
      .maybeSingle();

    if (readError) throw readError;

    if (existing?.reaction === reaction) {
      const { error } = await client
        .from('review_reactions')
        .delete()
        .eq('rating_id', ratingId)
        .eq('user_id', userId);
      if (error) throw error;
      return null;
    }

    const { error } = await client.from('review_reactions').upsert(
      { rating_id: ratingId, user_id: userId, reaction },
      { onConflict: 'rating_id,user_id' }
    );
    if (error) throw error;
    return reaction;
  },

  async listComments() {
    const client = ensureClient();
    const { data, error } = await client
      .from('review_comments')
      .select(
        `
        id,
        rating_id,
        user_id,
        body,
        created_at,
        profiles (
          full_name,
          avatar_url,
          email
        )
      `
      )
      .order('created_at', { ascending: true });

    if (error) throw error;
    return data || [];
  },

  async addComment(ratingId, userId, body) {
    const client = ensureClient();
    const { data, error } = await client
      .from('review_comments')
      .insert({ rating_id: ratingId, user_id: userId, body })
      .select('id, rating_id, user_id, body, created_at')
      .single();

    if (error) throw error;
    return data;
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
