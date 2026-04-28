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
    INVALID_REFRESH_TOKEN(HttpStatus.UNAUTHORIZED, "A004", "유효하지 않은 리프레시 토큰입니다."),
    EXPIRED_TOKEN(HttpStatus.UNAUTHORIZED, "A005", "만료된 토큰입니다."),
    LOGGED_OUT_TOKEN(HttpStatus.UNAUTHORIZED, "A006", "로그아웃된 토큰입니다."),
    REFRESH_TOKEN_NOT_FOUND(HttpStatus.UNAUTHORIZED, "A007", "리프레시 토큰이 없습니다."),
    INVALID_ORIGIN(HttpStatus.FORBIDDEN, "A008", "허용되지 않은 요청 출처입니다."),

    // OAuth
    OAUTH_PROVIDER_NOT_SUPPORTED(HttpStatus.BAD_REQUEST, "O001", "지원하지 않는 소셜 로그인입니다."),
    OAUTH_AUTHENTICATION_FAILED(HttpStatus.UNAUTHORIZED, "O002", "소셜 로그인 인증에 실패했습니다."),
    OAUTH_INVALID_REQUEST(HttpStatus.BAD_REQUEST, "O003", "소셜 로그인 요청이 유효하지 않습니다."),
    OAUTH_USER_INFO_FAILED(HttpStatus.BAD_GATEWAY, "O004", "소셜 로그인 사용자 정보 조회에 실패했습니다."),

    // 유저
    USER_NOT_FOUND(HttpStatus.NOT_FOUND, "U001", "사용자를 찾을 수 없습니다."),
    DUPLICATE_NICKNAME(HttpStatus.CONFLICT, "U002", "이미 사용 중인 닉네임입니다."),
    INVALID_NICKNAME_FORMAT(HttpStatus.BAD_REQUEST, "U003", "닉네임 형식이 올바르지 않습니다."),
    FORBIDDEN_NICKNAME(HttpStatus.BAD_REQUEST, "U004", "사용할 수 없는 닉네임입니다."),
    NICKNAME_RESERVED(HttpStatus.CONFLICT, "U005", "예약된 닉네임입니다. 30일 후 사용 가능합니다."),
    ALREADY_WITHDRAWN_USER(HttpStatus.BAD_REQUEST, "U006", "이미 탈퇴한 사용자입니다."),
    NICKNAME_GENERATION_FAILED(HttpStatus.INTERNAL_SERVER_ERROR, "U007", "닉네임 자동 생성에 실패했습니다."),

    // 프레임
    FRAME_NOT_FOUND(HttpStatus.NOT_FOUND, "F001", "프레임을 찾을 수 없습니다."),

    // 에셋
    ASSET_NOT_FOUND(HttpStatus.NOT_FOUND, "AS001", "에셋을 찾을 수 없습니다."),
    ASSET_TITLE_REQUIRED(HttpStatus.BAD_REQUEST, "AS002", "공개 에셋은 이름이 필요합니다."),

    // 카테고리
    CATEGORY_NOT_FOUND(HttpStatus.NOT_FOUND, "CA001", "존재하지 않는 카테고리입니다."),

    // 찜
    ALREADY_LIKED(HttpStatus.CONFLICT, "L001", "이미 찜한 대상입니다."),
    LIKE_NOT_FOUND(HttpStatus.NOT_FOUND, "L002", "찜 내역을 찾을 수 없습니다."),

    // 사진
    PHOTO_NOT_FOUND(HttpStatus.NOT_FOUND, "P001", "사진을 찾을 수 없습니다."),

    // AI 처리
    AI_PROCESSING_FAILED(HttpStatus.INTERNAL_SERVER_ERROR, "AI001", "AI 처리 중 오류가 발생했습니다."),
    AI_TIMEOUT(HttpStatus.GATEWAY_TIMEOUT, "AI002", "AI 처리 시간이 초과되었습니다. 잠시 후 다시 시도해주세요."),
    AI_IMAGE_TOO_LARGE(HttpStatus.BAD_REQUEST, "AI003", "이미지 크기가 너무 큽니다. 20MB 이하로 업로드해주세요."),
    AI_IMAGE_FETCH_FAILED(HttpStatus.BAD_GATEWAY, "AI004", "이미지를 가져올 수 없습니다.");

    private final HttpStatus status;
    private final String code;
    private final String message;
}
