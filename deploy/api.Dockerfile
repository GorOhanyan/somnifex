FROM rust:1-bookworm AS build
# Same layout as the repo: the code embeds files from ../data at compile time.
WORKDIR /w/backend
COPY data /w/data
COPY backend/Cargo.toml backend/Cargo.lock ./
COPY backend/src ./src
COPY backend/migrations ./migrations
RUN cargo build --release

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=build /w/backend/target/release/erazahan-api /usr/local/bin/erazahan-api
ENV DATA_DIR=/app/data API_ADDR=0.0.0.0:8787 RUST_LOG=info
WORKDIR /app
COPY data ./data
CMD ["erazahan-api"]
