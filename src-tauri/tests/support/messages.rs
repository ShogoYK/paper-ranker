pub fn unopened(error: impl std::fmt::Display) -> String {
    format!("Não foi possível abrir os dados do Paper Ranker: {error}")
}
