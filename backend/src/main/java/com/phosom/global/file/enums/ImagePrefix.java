package com.phosom.global.file.enums;

import lombok.Getter;

@Getter
public enum ImagePrefix {
    PROFILES("profiles"),
    FRAMES("frames"),
    STICKERS("stickers"),
    PHOTOS("photos"); // API 명세 기준 촬영 완료 사진

    private final String path;

    ImagePrefix(String path) {
        this.path = path;
    }
}
