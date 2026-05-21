-- =============================================
-- Auth/User 인증 기반 보강
-- =============================================

-- 소셜 로그인 유저 식별 유니크 (탈퇴 유저 제외)
CREATE UNIQUE INDEX idx_users_provider_provider_id
    ON users (provider, provider_id)
    WHERE deleted_at IS NULL AND provider IS NOT NULL;

-- 활성 유저 닉네임 유니크 (탈퇴 유저 제외)
CREATE UNIQUE INDEX idx_users_nickname
    ON users (nickname)
    WHERE deleted_at IS NULL AND nickname IS NOT NULL;

-- 탈퇴 유저 닉네임 30일 재사용 락
CREATE TABLE reserved_nicknames (
                                    nickname    VARCHAR(50) NOT NULL,
                                    reserved_at TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
                                    release_at  TIMESTAMP   NOT NULL
);

ALTER TABLE reserved_nicknames ADD CONSTRAINT pk_reserved_nicknames
    PRIMARY KEY (nickname);

CREATE INDEX idx_reserved_nicknames_release_at
    ON reserved_nicknames (release_at);
