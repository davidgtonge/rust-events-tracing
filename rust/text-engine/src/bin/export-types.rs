fn main() {
    text_engine::export_types().expect("failed to export TypeScript types");
    eprintln!("exported → rust-events-tracing/src/generated/engine-types.ts");
}
