package com.phosom.domain.photo.service;

import com.phosom.domain.frame.entity.Frame;
import com.phosom.domain.frame.repository.FrameRepository;
import com.phosom.domain.photo.dto.PhotoResponse;
import com.phosom.domain.photo.dto.PhotoSaveRequest;
import com.phosom.domain.photo.dto.PhotoSaveResponse;
import com.phosom.domain.photo.entity.Photo;
import com.phosom.domain.photo.repository.PhotoRepository;
import com.phosom.domain.user.entity.User;
import com.phosom.domain.user.repository.UserRepository;
import com.phosom.global.common.exception.BusinessException;
import com.phosom.global.common.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PhotoService {

    private final PhotoRepository photoRepository;
    private final UserRepository userRepository;
    private final FrameRepository frameRepository;

    @Transactional
    public PhotoSaveResponse savePhoto(Long userId, PhotoSaveRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

        Frame frame = frameRepository.findById(request.frameId())
                .orElseThrow(() -> new BusinessException(ErrorCode.FRAME_NOT_FOUND));

        Photo photo = Photo.builder()
                .user(user)
                .frame(frame)
                .imageUrl(request.imageUrl())
                .build();

        return PhotoSaveResponse.from(photoRepository.save(photo));
    }

    @Transactional
    public void deletePhoto(Long photoId, Long userId) {
        Photo photo = photoRepository.findById(photoId)
                .orElseThrow(() -> new BusinessException(ErrorCode.PHOTO_NOT_FOUND));

        if (!photo.getUser().getId().equals(userId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }

        photoRepository.delete(photo);
    }

    public Page<PhotoResponse> getMyPhotos(Long userId, Pageable pageable) {
        return photoRepository
                .findAllByUserId(userId, pageable)
                .map(PhotoResponse::from);
    }
}
