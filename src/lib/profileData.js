export async function fetchAuthenticatedProfile(supabase, userId) {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (error || !data) {
    return {
      profile: null,
      error: error || new Error("Não encontramos o perfil desta conta. Entre em contato com a administração."),
    };
  }

  if (data.status !== "approved") {
    return { profile: data, error: null };
  }

  const [rankResult, expResult] = await Promise.all([
    data.community_rank_id
      ? supabase
          .from("community_ranks")
          .select("*")
          .eq("id", data.community_rank_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from("member_exp_balances")
      .select("exp_total")
      .eq("member_id", data.id)
      .maybeSingle(),
  ]);

  return {
    profile: {
      ...data,
      community_ranks: rankResult.data || null,
      exp_total: Number(expResult.data?.exp_total || 0),
    },
    error: rankResult.error || expResult.error || null,
  };
}
