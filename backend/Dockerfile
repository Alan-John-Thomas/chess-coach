# Stage 1: Build Spring Boot JAR with Maven
FROM eclipse-temurin:21-jdk-jammy AS builder
WORKDIR /app

COPY pom.xml .
COPY .mvn .mvn
COPY mvnw .
RUN chmod +x mvnw && ./mvnw dependency:go-offline -B

COPY src src
RUN ./mvnw clean package -DskipTests -B

# Stage 2: Minimal runtime with Java 21 + Stockfish
FROM eclipse-temurin:21-jre-jammy AS runtime
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends stockfish \
    && rm -rf /var/lib/apt/lists/*

COPY --from=builder /app/target/*.jar app.jar

ENV SPRING_PROFILES_ACTIVE=prod
ENV STOCKFISH_PATH=/usr/games/stockfish

EXPOSE 8080

# Cap JVM heap so Java + Stockfish fit inside 512 MB free-tier containers
ENTRYPOINT ["java", "-Xmx280m", "-Djava.security.egd=file:/dev/./urandom", "-jar", "app.jar"]
