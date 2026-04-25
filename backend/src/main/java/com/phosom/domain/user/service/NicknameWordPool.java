package com.phosom.domain.user.service;

import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

public final class NicknameWordPool {

    private NicknameWordPool() {
    }

    public static final List<String> ADJECTIVES = List.of(
            "행복한", "즐거운", "신나는", "똑똑한", "귀여운",
            "용감한", "친절한", "차분한", "따뜻한", "시원한",
            "활발한", "다정한", "빛나는", "수상한", "빠른",
            "느긋한", "든든한", "상냥한", "명랑한", "깔끔한",
            "우아한", "영리한", "솔직한", "화사한", "고요한",
            "엉뚱한", "산뜻한", "포근한", "발랄한", "평온한",
            "새로운", "우직한", "야무진", "다부진", "알찬",
            "멋진", "의젓한", "늠름한", "씩씩한", "당찬"
    );

    public static final List<String> ANIMALS = List.of(
            "다람쥐", "펭귄", "토끼", "여우", "곰",
            "사자", "호랑이", "강아지", "고양이", "햄스터",
            "너구리", "수달", "부엉이", "코알라", "판다",
            "사슴", "늑대", "공작", "앵무새", "거북이",
            "두더지", "미어캣", "카피바라", "알파카", "오리",
            "고래", "돌고래", "물개", "펠리컨", "비버",
            "고슴도치", "라쿤", "박쥐", "두루미", "표범",
            "치타", "사막여우", "북극곰", "송골매", "매"
    );

    public static String randomAdjective() {
        return ADJECTIVES.get(ThreadLocalRandom.current().nextInt(ADJECTIVES.size()));
    }

    public static String randomAnimal() {
        return ANIMALS.get(ThreadLocalRandom.current().nextInt(ANIMALS.size()));
    }
}
