import React, { useState } from "react";
import { showAlert, showConfirm } from "@/stores/useDialogStore";
import styled from "styled-components";
import { deleteItem, updateItem } from "@/apis/rentalAdmin.ts";
import { Items } from "@/apis/rental.ts";
import { trackEvent } from "@/utils/mixpanel";

const EditItemModal = ({
  item,
  onClose,
  onSave,
}: {
  item: Items;
  onClose: () => void;
  onSave: () => void;
}) => {
  const [formData, setFormData] = useState({
    itemCategory: item.itemCategory,
    name: item.name,
    totalQuantity: item.totalQuantity,
    deposit: item.deposit,
  });

  const [images, setImages] = useState<File[]>([]); // 이미지 파일 상태 추가

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleSave = async () => {
    const { itemCategory, name, totalQuantity, deposit } = formData;
    console.log(itemCategory, name, totalQuantity, deposit);

    // 유효성 검사: 모든 필수 입력값 확인
    if (!itemCategory || !name.trim() || !totalQuantity || !deposit) {
      void showAlert("모든 필수 항목을 입력해 주세요.");
      return;
    }

    try {
      if (item.id != null) {
        await updateItem(item.id, formData, images);
        trackEvent("[물품대여] 물품 수정 완료", {
          물품_id: item.id,
          카테고리: formData.itemCategory,
        });
        onSave(); // 리스트 갱신
        await showAlert("수정되었어요.");
        onClose();
      }
    } catch (error) {
      void showAlert("수정 중 오류가 발생했어요.");
      console.error("수정 중 오류 발생:", error);
    }
  };

  const handleDelete = async () => {
    const confirmed = await showConfirm("이 물품을 삭제할까요?", {
      confirmText: "삭제",
      confirmVariant: "danger",
    });
    if (confirmed) {
      try {
        if (item.id != null) {
          await deleteItem(item.id);
          trackEvent("[물품대여] 물품 삭제 완료", {
            물품_id: item.id,
          });
          void showAlert("삭제되었어요.");
        }
        onSave(); // 리스트 갱신
        onClose();
      } catch (error) {
        console.error("삭제 중 오류 발생:", error);
      }
    }
  };

  // 이미지 파일 선택 함수
  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
      setImages(Array.from(files));
    }
  };

  return (
    <ModalOverlay>
      <ModalContent>
        <h2>물품 수정</h2>
        <Form>
          <Label>
            이름
            <Input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
            />
          </Label>
          <Label>
            카테고리
            <Select
              name="itemCategory"
              value={formData.itemCategory}
              onChange={handleChange}
            >
              <option value="broadcast_equipment">방송 장비</option>
              <option value="tent">천막</option>
              <option value="sports_equipment">체육물품</option>
              <option value="other">기타</option>
            </Select>
          </Label>
          <Label>
            수량
            <Input
              type="number"
              name="totalQuantity"
              value={formData.totalQuantity}
              onChange={handleChange}
            />
          </Label>
          <Label>
            보증금
            <Input
              type="number"
              name="deposit"
              value={formData.deposit}
              onChange={handleChange}
            />
          </Label>
          <Label>
            이미지 변경
            <input
              id="images"
              type="file"
              accept="image/*"
              multiple
              onChange={handleImageChange}
            />{" "}
          </Label>
        </Form>
        <Buttons>
          <CancelButton onClick={onClose}>취소</CancelButton>
          <SaveButton onClick={handleSave}>저장</SaveButton>
          <DeleteButton onClick={handleDelete}>삭제</DeleteButton>
        </Buttons>
      </ModalContent>
    </ModalOverlay>
  );
};

const ModalOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
`;

const ModalContent = styled.div`
  background: var(--bg-base);
  padding: 24px;
  border-radius: 12px;
  width: 420px;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.15);
`;

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const Label = styled.label`
  font-weight: 500;
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const Input = styled.input`
  padding: 10px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  font-size: 16px;
  width: 100%;
`;

const Select = styled.select`
  padding: 10px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  font-size: 16px;
  width: 100%;
`;

const Buttons = styled.div`
  display: flex;
  justify-content: space-between;
  margin-top: 20px;
`;

const Button = styled.button`
  padding: 10px 16px;
  border: none;
  border-radius: 6px;
  font-size: 16px;
  cursor: pointer;
  transition: 0.2s;

  &:hover {
    opacity: 0.8;
  }
`;

const CancelButton = styled(Button)`
  background: var(--gray-300);
`;

const SaveButton = styled(Button)`
  background: var(--interactive-primary);
  color: var(--text-on-brand);
`;

const DeleteButton = styled(Button)`
  background: var(--red-500);
  color: var(--text-inverse);
`;

export default EditItemModal;
