package com.phosom.global.common.exception;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

@Getter
@RequiredArgsConstructor
public enum ErrorCode {

    // 공통
    INVALID_INPUT_VALUE(HttpStatus.BAD_REQUEST, "C001", "입력값이 유효하지 않습니다."),
    METHOD_NOT_ALLOWED(HttpStatus.METHOD_NOT_ALLOWED, "C002", "허용되지 않는 메서드입니다."),
    INTERNAL_SERVER_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "C003", "서버 내부 오류가 발생했습니다."),
    INVALID_TYPE_VALUE(HttpStatus.BAD_REQUEST, "C004", "요청 값의 타입이 올바르지 않습니다."),

    // 인증/인가
    UNAUTHORIZED(HttpStatus.UNAUTHORIZED, "A001", "인증이 필요합니다."),
    FORBIDDEN(HttpStatus.FORBIDDEN, "A002", "접근 권한이 없습니다."),
    INVALID_TOKEN(HttpStatus.UNAUTHORIZED, "A003", "유효하지 않은 토큰입니다."),

    // 유저
    USER_NOT_FOUND(HttpStatus.NOT_FOUND, "U001", "사용자를 찾을 수 없습니다."),
    DUPLICATE_NICKNAME(HttpStatus.CONFLICT, "U002", "이미 사용 중인 닉네임입니다."),

    // 프레임
    FRAME_NOT_FOUND(HttpStatus.NOT_FOUND, "F001", "프레임을 찾을 수 없습니다."),

    // 에셋
    ASSET_NOT_FOUND(HttpStatus.NOT_FOUND, "AS001", "에셋을 찾을 수 없습니다."),
    ASSET_TITLE_REQUIRED(HttpStatus.BAD_REQUEST, "AS002", "공개 에셋은 이름이 필요합니다."),

    // 카테고리
    CATEGORY_NOT_FOUND(HttpStatus.NOT_FOUND, "CA001", "존재하지 않는 카테고리입니다."),

    // 찜
    ALREADY_LIKED(HttpStatus.CONFLICT, "L001", "이미 찜한 대상입니다."),
    LIKE_NOT_FOUND(HttpStatus.NOT_FOUND, "L002", "찜 내역을 찾을 수 없습니다.");

    private final HttpStatus status;
    private final String code;
    private final String message;
}