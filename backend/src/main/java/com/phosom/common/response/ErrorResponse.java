package com.phosom.common.response;

import com.phosom.common.exception.ErrorCode;
import lombok.Getter;

@Getter
public class ErrorResponse {

    private final boolean success = false;
    private final String code;
    private final String message;

    private ErrorResponse(String code, String message) {
        this.code = code;
        this.message = message;
    }

    public static ErrorResponse of(ErrorCode errorCode) {
        return new ErrorResponse(errorCode.getCode(), errorCode.getMessage());
    }

    public static ErrorResponse of(ErrorCode errorCode, String overrideMessage) {
        return new ErrorResponse(errorCode.getCode(), overrideMessage);
    }
}