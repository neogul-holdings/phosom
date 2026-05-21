# 📊 PHOSOM 데이터베이스 설계도 (ERD)

> **최종 수정일:** 2026-04-20
> ⚠️ **주의사항:** 해당 문서는 Mermaid 기반으로 작성되었습니다. 최신 상세 스펙이나 실시간 변경 사항은 [ERDCloud 링크](https://www.erdcloud.com/d/gdDBHrshtQGiLSDui)를 우선적으로 참고해 주세요!

![ERD](F201_ERD.png)
```mermaid
erDiagram
    Users ||--o{ User_Frames : "owns/likes"
    Users ||--o{ User_Stickers : "saves"
    Users ||--o{ Photos : "takes"
    Users ||--o{ Point_History : "has logs"
    Users ||--o{ Notifications : "receives"
    Users ||--o{ Frames : "creates"
    Users ||--o{ Stickers : "creates"

    Frames ||--o{ User_Frames : "referenced by"
    Frames ||--o{ Photos : "used in"
    Frames ||--o{ Frame_Categories : "categorized as"

    Stickers ||--o{ User_Stickers : "referenced by"
    Stickers ||--o{ Sticker_Categories : "categorized as"

    Categories ||--o{ Frame_Categories : "maps to"
    Categories ||--o{ Sticker_Categories : "maps to"

    Users {
        bigint id PK "고유 식별자"
        varchar email "사용자 이메일"
        varchar nickname "닉네임"
        varchar provider "OAuth 제공자"
        varchar provider_id "OAuth 고유 식별값"
        varchar image_url "프로필 사진 S3 주소"
        boolean is_active "탈퇴 여부"
        datetime created_at "가입 일시"
        bigint point "보유 포인트"
    }

    Frames {
        bigint id PK "고유 식별자"
        bigint creator_id FK "프레임 제작자 ID"
        varchar title "프레임 제목"
        text description "프레임 상세 설명"
        varchar image_url "프레임 이미지 S3 주소"
        jsonb recipe_json "스티커/에셋 좌표 및 정보"
        int price "판매 가격"
        enum is_public "공개 여부"
        datetime created_at "생성 일시"
        uuid share_id "외부 노출용 고유 난수"
    }

    User_Frames {
        bigint user_id PK, FK "사용자 ID"
        bigint frame_id PK, FK "프레임 ID"
        boolean is_owned "구매/찜 여부"
        datetime created_at "담은/구매 일시"
    }

    Photos {
        bigint id PK "로그 식별자"
        bigint user_id FK "사용자 ID"
        bigint frame_id FK "프레임 ID"
        varchar image_url "S3 주소"
        datetime created_at "촬영 일시"
    }

    Stickers {
        bigint id PK "고유 식별자"
        bigint creator_id FK "제작자 ID"
        varchar title "스티커 제목"
        varchar image_url "스티커 이미지 S3 주소"
        datetime created_at "등록 일시"
        enum is_public "공개 여부"
        uuid file_uuid "파일 식별자"
    }

    User_Stickers {
        bigint user_id PK, FK "사용자 ID"
        bigint sticker_id PK, FK "스티커 ID"
        datetime created_at "등록 일시"
    }

    Categories {
        bigint id PK "고유 식별자"
        varchar name "태그명"
        enum target_type "적용 대상"
    }

    Frame_Categories {
        bigint frame_id PK, FK "프레임 ID"
        bigint category_id PK, FK "카테고리 ID"
    }

    Sticker_Categories {
        bigint sticker_id PK, FK "스티커 ID"
        bigint category_id PK, FK "카테고리 ID"
    }

    Point_History {
        bigint id PK "로그 식별자"
        bigint user_id FK "사용자 ID"
        int amount "변동 금액"
        varchar type "변동 사유"
        datetime created_at "발생 일시"
    }

    Notifications {
        bigint id PK "고유 식별자"
        bigint user_id FK "사용자 ID"
        varchar type "알림 유형"
        text message "알림 본문 내용"
        boolean is_read "읽음 여부"
        datetime created_at "알림 발생 일시"
    }

    Banners {
        bigint id PK "배너 고유 식별자"
        varchar image_url "S3 주소"
        varchar link_url "이동 목적지 경로"
        int priority "정렬 기준"
        boolean is_active "활성화 여부"
        datetime created_at "생성 일시"
    }
```