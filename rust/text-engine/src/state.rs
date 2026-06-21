use crate::timing::TimingState;

#[derive(Debug, Clone, PartialEq, Default)]
pub struct AppState {
    pub text: String,
    pub timings: TimingState,
}

impl AppState {
    pub fn initial() -> Self {
        Self::default()
    }
}
