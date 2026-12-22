import React, { useId, useLayoutEffect, useRef } from 'react';
import './quiz-ui.css';

interface RetestConfirmDialogProps {
    onConfirm: () => void;
    onCancel: () => void;
}

/** 重測會清掉目前結果，先確認。沿用 ResumeModal 的原生 dialog 與樣式；Esc 等於取消。 */
const RetestConfirmDialog: React.FC<RetestConfirmDialogProps> = ({ onConfirm, onCancel }) => {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    const descriptionId = useId();
    // layout effect：在節點移除前關閉，焦點才會回到原本的按鈕。
    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        dialog.showModal();
        return () => dialog.close();
    }, []);

    return (
        <dialog ref={dialogRef} className="quiz-resume" aria-labelledby={titleId} aria-describedby={descriptionId}
            onCancel={event => { event.preventDefault(); onCancel(); }}>
            <h2 id={titleId} className="text-2xl font-serif font-medium text-kiwi-dark mb-3">要重新開始嗎？</h2>
            <p id={descriptionId} className="text-gray-600 text-base leading-relaxed mb-8">目前的結果會消失。</p>
            <div className="quiz-resume-actions">
                <button type="button" autoFocus onClick={onCancel}
                    className="flex-1 bg-kiwi-dark text-white py-3.5 px-6 font-medium tracking-wide">
                    取消
                </button>
                <button type="button" onClick={onConfirm}
                    className="flex-1 border-2 border-gray-200 text-gray-700 py-3.5 px-6 hover:border-kiwi-dark hover:text-kiwi-dark font-medium tracking-wide">
                    重新開始
                </button>
            </div>
        </dialog>
    );
};

export default RetestConfirmDialog;
