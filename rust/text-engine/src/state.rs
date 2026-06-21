#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct AppState {
    pub text: String,
}

impl AppState {
    pub fn initial() -> Self {
        Self::default()
    }
}
