export async function submitPortalAuth(supabase, { authMode, email, password, username, displayName }) {
  if (authMode === "signup") {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { username: username.trim(), display_name: displayName.trim() } },
    });
    if (error) throw error;
    return {
      mode: "login",
      message: "Cadastro enviado com sucesso! Atenção: sua conta ainda precisa ser aprovada pela equipe antes de você acessar o portal. Acompanhe o e-mail informado e confira também o spam/lixo eletrônico: as mensagens sobre a aprovação podem cair nessa pasta. A análise pode levar até 24 horas.",
    };
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return { mode: authMode, message: "" };
}
