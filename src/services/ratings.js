import { api } from './api.js?v=31';

function mapReview(row) {
  if (row.profiles) {
    return { ...row, is_visible: row.is_visible !== false };
  }
  return {
    id: row.id,
    overall: row.overall,
    cleanliness: row.cleanliness,
    safety: row.safety,
    facilities: row.facilities,
    value_for_money: row.value_for_money,
    comment: row.comment,
    created_at: row.created_at,
    updated_at: row.updated_at,
    user_id: row.user_id,
    is_visible: true,
    profiles: {
      full_name: row.full_name,
      avatar_url: row.avatar_url,
    },
  };
}

function mapComment(row) {
  if (row.profiles) return row;
  return {
    id: row.id,
    rating_id: row.rating_id,
    body: row.body,
    created_at: row.created_at,
    profiles: {
      full_name: row.full_name,
      avatar_url: row.avatar_url,
    },
  };
}

export const ratingsService = {
  async getStats() {
    return api('/ratings/stats');
  },

  async listPublic() {
    const rows = await api('/ratings/public');
    return (rows || []).map(mapReview);
  },

  async listAllForAdmin() {
    return api('/admin/ratings', { auth: true });
  },

  async getMine(userId) {
    if (!userId) return null;
    return api('/ratings/mine', { auth: true });
  },

  async upsertMine(_userId, payload) {
    return api('/ratings', {
      method: 'POST',
      auth: true,
      body: {
        overall: Number(payload.overall),
        cleanliness: payload.cleanliness ? Number(payload.cleanliness) : null,
        safety: payload.safety ? Number(payload.safety) : null,
        facilities: payload.facilities ? Number(payload.facilities) : null,
        ...(payload.value_for_money
          ? { value_for_money: Number(payload.value_for_money) }
          : {}),
        comment: (payload.comment || '').trim() || null,
      },
    });
  },

  async setVisibility(id, isVisible) {
    await api(`/ratings/${id}/visibility`, {
      method: 'PATCH',
      auth: true,
      body: { is_visible: isVisible },
    });
  },

  async remove(id) {
    await api(`/ratings/${id}`, { method: 'DELETE', auth: true });
  },

  async listReactionSummary() {
    return api('/reactions');
  },

  async setReaction(ratingId, _userId, reaction) {
    const data = await api('/reactions', {
      method: 'POST',
      auth: true,
      body: { rating_id: ratingId, reaction },
    });
    return data?.reaction ?? null;
  },

  async listComments() {
    const rows = await api('/comments');
    return (rows || []).map(mapComment);
  },

  async addComment(ratingId, _userId, body) {
    return api('/comments', {
      method: 'POST',
      auth: true,
      body: { rating_id: ratingId, body },
    });
  },

  async listProfilesForAdmin() {
    return api('/admin/profiles', { auth: true });
  },
};
