package com.phosom.global.infra.runpod;

import lombok.Getter;

@Getter
public class RunpodResponse {
    private String id;
    private String status;
    private Output output;

    @Getter
    public static class Output {
        private String image;
        private ErrorInfo errorInfo;
    }

    @Getter
    public static class ErrorInfo {
        private String code;
        private String message;
        private String detail;
    }
}
