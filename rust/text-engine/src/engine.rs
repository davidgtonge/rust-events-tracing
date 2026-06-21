use engine_kernel::diff_serializable_checked;
use crate::protocol::{WorkerInput, WorkerOutput};
use crate::state::AppState;
use crate::update::reduce;
use crate::view_model::{select_view_model, ViewModel};

pub struct Engine {
    state: AppState,
    view_model: ViewModel,
}

impl Default for Engine {
    fn default() -> Self {
        Self::new()
    }
}

impl Engine {
    pub fn new() -> Self {
        let state = AppState::initial();
        let view_model = select_view_model(&state);
        Self { state, view_model }
    }

    pub fn dispatch(&mut self, input: &WorkerInput) -> WorkerOutput {
        match input {
            WorkerInput::Init => {
                self.state = AppState::initial();
                self.view_model = select_view_model(&self.state);
                WorkerOutput::Initialized {
                    view_model: self.view_model.clone(),
                    effects: vec![],
                }
            }
            WorkerInput::Event { event } => {
                let prev_vm = self.view_model.clone();
                reduce(&mut self.state, event);
                self.view_model = select_view_model(&self.state);
                let patches = diff_serializable_checked(&prev_vm, &self.view_model);
                WorkerOutput::Response {
                    patches,
                    effects: vec![],
                    diagnostics: vec![],
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::event::AppEvent;

    #[test]
    fn keystroke_produces_text_patch() {
        let mut engine = Engine::new();
        let _ = engine.dispatch(&WorkerInput::Init);
        let out = engine.dispatch(&WorkerInput::Event {
            event: AppEvent::UiInputChanged {
                value: "x".to_string(),
            },
        });
        match out {
            WorkerOutput::Response { patches, .. } => {
                assert!(!patches.is_empty());
            }
            other => panic!("unexpected {other:?}"),
        }
    }
}
