FROM jenkins/jenkins:2.555.1-lts

USER root

# 필수 패키지 설치
RUN apt-get clean && rm -rf /var/lib/apt/lists/* && \
    apt-get update && \
    apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    gnupg

# Node.js 20 설치 (NodeSource 공식 저장소)
RUN curl -fsSL https://deb.nodesource.com/setup_20.x | bash - && \
    apt-get install -y --no-install-recommends nodejs && \
    apt-get clean && rm -rf /var/lib/apt/lists/*

# 설치 확인
RUN node --version && npm --version

USER jenkins