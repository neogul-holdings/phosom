package com.phosom.global.file.enums;

import lombok.Getter;

@Getter
public enum ImagePrefix {
    PROFILES("profiles"),
    FRAMES("frames"),
    ASSETS("assets"),
    PHOTOS("photos");

    private final String path;

    ImagePrefix(String path) {
        this.path = path;
    }
}
