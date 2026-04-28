package com.phosom.global.infra.runpod;

import com.phosom.global.common.exception.BusinessException;
import com.phosom.global.common.exception.ErrorCode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.Map;

@Slf4j
@Component
public class RunpodClient {

    private final RestClient restClient;

    @Value("${runpod.api-key}")
    private String apiKey;

    @Value("${runpod.endpoint-url}")
    private String endpointUrl;

    @Value("${runpod.status-url}")
    private String statusUrl;

    public RunpodClient(@Qualifier("runpodRestClient") RestClient restClient) {
        this.restClient = restClient;
    }

    public String removeBg(String dataUri) {
        RunpodResponse result = restClient.post()
                .uri(endpointUrl)
                .header("Authorization", "Bearer " + apiKey)
                .header("Accept", "application/json") // 이거 추가
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("input", Map.of("image", dataUri)))
                .retrieve()
                .body(RunpodResponse.class);

        if (result == null) {
            throw new BusinessException(ErrorCode.AI_PROCESSING_FAILED);
        }

        if ("IN_PROGRESS".equals(result.getStatus()) ||
                "IN_QUEUE".equals(result.getStatus())) {
            log.warn("Runpod 비동기 전환됨. 폴링 시작. jobId: {}", result.getId());
            return pollUntilCompleted(result.getId());
        }

        if (!"COMPLETED".equals(result.getStatus())) {
            throw new BusinessException(ErrorCode.AI_PROCESSING_FAILED);
        }

        RunpodResponse.Output output = result.getOutput();
        if (output.getErrorInfo() != null) {
            handleRunpodError(output.getErrorInfo());
        }

        return output.getImage();
    }

    private void handleRunpodError(RunpodResponse.ErrorInfo err) {
        log.warn("Runpod 에러: code={}, message={}", err.getCode(), err.getMessage());
        switch (err.getCode()) {
            case "image_too_large"    -> throw new BusinessException(ErrorCode.AI_IMAGE_TOO_LARGE);
            case "image_fetch_failed" -> throw new BusinessException(ErrorCode.AI_IMAGE_FETCH_FAILED);
            case "invalid_input"      -> throw new BusinessException(ErrorCode.INVALID_INPUT_VALUE);
            default                   -> throw new BusinessException(ErrorCode.AI_PROCESSING_FAILED);
        }
    }

    private String pollUntilCompleted(String jobId) {
        for (int i = 0; i < 20; i++) {
            try {
                Thread.sleep(3000);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new BusinessException(ErrorCode.AI_PROCESSING_FAILED);
            }

            RunpodResponse statusResponse = restClient.get()
                    .uri(statusUrl + "/" + jobId)
                    .header("Authorization", "Bearer " + apiKey)
                    .retrieve()
                    .body(RunpodResponse.class);

            if (statusResponse == null) {
                throw new BusinessException(ErrorCode.AI_PROCESSING_FAILED);
            }

            switch (statusResponse.getStatus()) {
                case "COMPLETED" -> {
                    RunpodResponse.Output output = statusResponse.getOutput();
                    if (output.getErrorInfo() != null) {
                        handleRunpodError(output.getErrorInfo());
                    }
                    return output.getImage();
                }
                case "FAILED", "CANCELLED", "TIMED_OUT" ->
                        throw new BusinessException(ErrorCode.AI_PROCESSING_FAILED);
            }
        }
        throw new BusinessException(ErrorCode.AI_TIMEOUT);
    }
}
