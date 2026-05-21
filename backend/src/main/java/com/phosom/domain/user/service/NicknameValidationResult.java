package com.phosom.domain.user.service;

public enum NicknameValidationResult {
    OK(null),
    INVALID_FORMAT("형식이 올바르지 않습니다 (2-12자, 한글/영문/숫자/언더스코어)"),
    FORBIDDEN("사용할 수 없는 닉네임입니다"),
    DUPLICATED("이미 사용 중인 닉네임입니다"),
    RESERVED("잠시 후 사용 가능한 닉네임입니다");

    private final String message;

    NicknameValidationResult(String message) {
        this.message = message;
    }

    public String getMessage() {
        return message;
    }

    public boolean isAvailable() {
        return this == OK;
    }
}
