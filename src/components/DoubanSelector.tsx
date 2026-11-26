/* eslint-disable react-hooks/exhaustive-deps */

'use client';

import React, { useEffect, useRef, useState } from 'react';

interface SelectorOption {
  label: string;
  value: string;
}

interface DoubanSelectorProps {
  type: 'movie' | 'tv' | 'show';
  primarySelection?: string;
  secondarySelection?: string;
  onPrimaryChange: (value: string) => void;
  onSecondaryChange: (value: string) => void;
  // 电影专用：类型 / 年份 两个附加筛选
  genreSelection?: string;
  yearSelection?: string;
  onGenreChange?: (value: string) => void;
  onYearChange?: (value: string) => void;
}

const DoubanSelector: React.FC<DoubanSelectorProps> = ({
  type,
  primarySelection,
  secondarySelection,
  onPrimaryChange,
  onSecondaryChange,
  genreSelection = '全部',
  yearSelection = '全部',
  onGenreChange,
  onYearChange,
}) => {
  // 为不同的选择器创建独立的refs和状态
  const primaryContainerRef = useRef<HTMLDivElement>(null);
  const primaryButtonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [primaryIndicatorStyle, setPrimaryIndicatorStyle] = useState<{
    left: number;
    width: number;
  }>({ left: 0, width: 0 });

  const secondaryContainerRef = useRef<HTMLDivElement>(null);
  const secondaryButtonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [secondaryIndicatorStyle, setSecondaryIndicatorStyle] = useState<{
    left: number;
    width: number;
  }>({ left: 0, width: 0 });

  // 电影的一级选择器选项
  const moviePrimaryOptions: SelectorOption[] = [
    { label: '热门电影', value: '热门' },
    { label: '最新电影', value: '最新' },
    { label: '豆瓣高分', value: '豆瓣高分' },
    { label: '冷门佳片', value: '冷门佳片' },
  ];

  // 电影的二级选择器选项
  const movieSecondaryOptions: SelectorOption[] = [
    { label: '全部', value: '全部' },
    { label: '华语', value: '华语' },
    { label: '欧美', value: '欧美' },
    { label: '大陆', value: '大陆' },
    { label: '香港', value: '香港' },
    { label: '台湾', value: '台湾' },
    { label: '美国', value: '美国' },
    { label: '英国', value: '英国' },
    { label: '法国', value: '法国' },
    { label: '德国', value: '德国' },
    { label: '意大利', value: '意大利' },
    { label: '西班牙', value: '西班牙' },
    { label: '俄罗斯', value: '俄罗斯' },
    { label: '加拿大', value: '加拿大' },
    { label: '澳大利亚', value: '澳大利亚' },
    { label: '韩国', value: '韩国' },
    { label: '日本', value: '日本' },
    { label: '泰国', value: '泰国' },
    { label: '印度', value: '印度' },
  ];

  // 电视剧选择器选项
  const tvOptions: SelectorOption[] = [
    { label: '全部', value: 'tv' },
    { label: '国产', value: 'tv_domestic' },
    { label: '欧美', value: 'tv_american' },
    { label: '日本', value: 'tv_japanese' },
    { label: '韩国', value: 'tv_korean' },
    { label: '动漫', value: 'tv_animation' },
    { label: '纪录片', value: 'tv_documentary' },
  ];

  // 综艺选择器选项
  const showOptions: SelectorOption[] = [
    { label: '全部', value: 'show' },
    { label: '国内', value: 'show_domestic' },
    { label: '国外', value: 'show_foreign' },
  ];

  // 电影类型（豆瓣 genres）
  const movieGenreOptions: SelectorOption[] = [
    { label: '全部', value: '全部' },
    { label: '剧情', value: '剧情' },
    { label: '喜剧', value: '喜剧' },
    { label: '动作', value: '动作' },
    { label: '爱情', value: '爱情' },
    { label: '科幻', value: '科幻' },
    { label: '动画', value: '动画' },
    { label: '悬疑', value: '悬疑' },
    { label: '惊悚', value: '惊悚' },
    { label: '恐怖', value: '恐怖' },
    { label: '犯罪', value: '犯罪' },
    { label: '纪录片', value: '纪录片' },
    { label: '奇幻', value: '奇幻' },
    { label: '冒险', value: '冒险' },
    { label: '武侠', value: '武侠' },
    { label: '历史', value: '历史' },
    { label: '战争', value: '战争' },
    { label: '传记', value: '传记' },
    { label: '音乐', value: '音乐' },
    { label: '家庭', value: '家庭' },
    { label: '儿童', value: '儿童' },
    { label: '其他', value: '其他' },
  ];

  // 剧集的具体类型（豆瓣 genres）
  const tvGenreOptions: SelectorOption[] = [
    { label: '全部', value: '全部' },
    { label: '剧情', value: '剧情' },
    { label: '喜剧', value: '喜剧' },
    { label: '爱情', value: '爱情' },
    { label: '科幻', value: '科幻' },
    { label: '悬疑', value: '悬疑' },
    { label: '惊悚', value: '惊悚' },
    { label: '犯罪', value: '犯罪' },
    { label: '动画', value: '动画' },
    { label: '历史', value: '历史' },
    { label: '战争', value: '战争' },
    { label: '奇幻', value: '奇幻' },
    { label: '冒险', value: '冒险' },
    { label: '传记', value: '传记' },
    { label: '古装', value: '古装' },
    { label: '武侠', value: '武侠' },
    { label: '家庭', value: '家庭' },
    { label: '纪录片', value: '纪录片' },
    { label: '其他', value: '其他' },
  ];

  // 综艺的具体类型（豆瓣 genres）
  const showGenreOptions: SelectorOption[] = [
    { label: '全部', value: '全部' },
    { label: '真人秀', value: '真人秀' },
    { label: '脱口秀', value: '脱口秀' },
    { label: '访谈', value: '访谈' },
    { label: '纪实', value: '纪实' },
    { label: '选秀', value: '选秀' },
    { label: '其他', value: '其他' },
  ];

  // 年份（豆瓣 year_range）
  const movieYearOptions: SelectorOption[] = [
    { label: '全部', value: '全部' },
    { label: '2026', value: '2026' },
    { label: '2025', value: '2025' },
    { label: '2024', value: '2024' },
    { label: '2023', value: '2023' },
    { label: '2022', value: '2022' },
    { label: '2021', value: '2021' },
    { label: '2020', value: '2020' },
    { label: '2020年代', value: '2020年代' },
    { label: '2010年代', value: '2010年代' },
    { label: '2000年代', value: '2000年代' },
    { label: '90年代', value: '90年代' },
    { label: '更早', value: '更早' },
  ];

  // 选项较多的一行：胶囊式横滑，选中项用白底高亮（不用滑动指示器，便于横向滚动）
  const renderScrollChips = (
    options: SelectorOption[],
    activeValue: string,
    onChange: (value: string) => void
  ) => (
    <div className='inline-flex bg-gray-200/60 rounded-full p-0.5 sm:p-1 dark:bg-gray-700/60 backdrop-blur-sm'>
      {options.map((option) => {
        const isActive = activeValue === option.value;
        return (
          <button
            key={option.value}
            onClick={() => onChange(option.value)}
            className={`px-2 py-1 sm:px-3 sm:py-1.5 text-xs sm:text-sm font-medium rounded-full whitespace-nowrap transition-all duration-200 ${
              isActive
                ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-500 dark:text-gray-100 cursor-default'
                : 'text-gray-700 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100 cursor-pointer'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );

  // 更新指示器位置的通用函数
  const updateIndicatorPosition = (
    activeIndex: number,
    containerRef: React.RefObject<HTMLDivElement>,
    buttonRefs: React.MutableRefObject<(HTMLButtonElement | null)[]>,
    setIndicatorStyle: React.Dispatch<
      React.SetStateAction<{ left: number; width: number }>
    >
  ) => {
    if (
      activeIndex >= 0 &&
      buttonRefs.current[activeIndex] &&
      containerRef.current
    ) {
      const timeoutId = setTimeout(() => {
        const button = buttonRefs.current[activeIndex];
        const container = containerRef.current;
        if (button && container) {
          const buttonRect = button.getBoundingClientRect();
          const containerRect = container.getBoundingClientRect();

          if (buttonRect.width > 0) {
            setIndicatorStyle({
              left: buttonRect.left - containerRect.left,
              width: buttonRect.width,
            });
          }
        }
      }, 0);
      return () => clearTimeout(timeoutId);
    }
  };

  // 组件挂载时立即计算初始位置
  useEffect(() => {
    // 主选择器初始位置
    if (type === 'movie') {
      const activeIndex = moviePrimaryOptions.findIndex(
        (opt) =>
          opt.value === (primarySelection || moviePrimaryOptions[0].value)
      );
      updateIndicatorPosition(
        activeIndex,
        primaryContainerRef,
        primaryButtonRefs,
        setPrimaryIndicatorStyle
      );
    }

    // 副选择器初始位置
    let secondaryActiveIndex = -1;
    if (type === 'movie') {
      secondaryActiveIndex = movieSecondaryOptions.findIndex(
        (opt) =>
          opt.value === (secondarySelection || movieSecondaryOptions[0].value)
      );
    } else if (type === 'tv') {
      secondaryActiveIndex = tvOptions.findIndex(
        (opt) => opt.value === (secondarySelection || tvOptions[0].value)
      );
    } else if (type === 'show') {
      secondaryActiveIndex = showOptions.findIndex(
        (opt) => opt.value === (secondarySelection || showOptions[0].value)
      );
    }

    if (secondaryActiveIndex >= 0) {
      updateIndicatorPosition(
        secondaryActiveIndex,
        secondaryContainerRef,
        secondaryButtonRefs,
        setSecondaryIndicatorStyle
      );
    }
  }, [type]); // 只在type变化时重新计算

  // 监听主选择器变化
  useEffect(() => {
    if (type === 'movie') {
      const activeIndex = moviePrimaryOptions.findIndex(
        (opt) => opt.value === primarySelection
      );
      const cleanup = updateIndicatorPosition(
        activeIndex,
        primaryContainerRef,
        primaryButtonRefs,
        setPrimaryIndicatorStyle
      );
      return cleanup;
    }
  }, [primarySelection]);

  // 监听副选择器变化
  useEffect(() => {
    let activeIndex = -1;
    let options: SelectorOption[] = [];

    if (type === 'movie') {
      activeIndex = movieSecondaryOptions.findIndex(
        (opt) => opt.value === secondarySelection
      );
      options = movieSecondaryOptions;
    } else if (type === 'tv') {
      activeIndex = tvOptions.findIndex(
        (opt) => opt.value === secondarySelection
      );
      options = tvOptions;
    } else if (type === 'show') {
      activeIndex = showOptions.findIndex(
        (opt) => opt.value === secondarySelection
      );
      options = showOptions;
    }

    if (options.length > 0) {
      const cleanup = updateIndicatorPosition(
        activeIndex,
        secondaryContainerRef,
        secondaryButtonRefs,
        setSecondaryIndicatorStyle
      );
      return cleanup;
    }
  }, [secondarySelection]);

  // 渲染胶囊式选择器
  const renderCapsuleSelector = (
    options: SelectorOption[],
    activeValue: string | undefined,
    onChange: (value: string) => void,
    isPrimary = false
  ) => {
    const containerRef = isPrimary
      ? primaryContainerRef
      : secondaryContainerRef;
    const buttonRefs = isPrimary ? primaryButtonRefs : secondaryButtonRefs;
    const indicatorStyle = isPrimary
      ? primaryIndicatorStyle
      : secondaryIndicatorStyle;

    return (
      <div
        ref={containerRef}
        className='relative inline-flex bg-gray-200/60 rounded-full p-0.5 sm:p-1 dark:bg-gray-700/60 backdrop-blur-sm'
      >
        {/* 滑动的白色背景指示器 */}
        {indicatorStyle.width > 0 && (
          <div
            className='absolute top-0.5 bottom-0.5 sm:top-1 sm:bottom-1 bg-white dark:bg-gray-500 rounded-full shadow-sm transition-all duration-300 ease-out'
            style={{
              left: `${indicatorStyle.left}px`,
              width: `${indicatorStyle.width}px`,
            }}
          />
        )}

        {options.map((option, index) => {
          const isActive = activeValue === option.value;
          return (
            <button
              key={option.value}
              ref={(el) => {
                buttonRefs.current[index] = el;
              }}
              onClick={() => onChange(option.value)}
              className={`relative z-10 px-2 py-1 sm:px-4 sm:py-2 text-xs sm:text-sm font-medium rounded-full transition-all duration-200 whitespace-nowrap ${
                isActive
                  ? 'text-gray-900 dark:text-gray-100 cursor-default'
                  : 'text-gray-700 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100 cursor-pointer'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className='space-y-4 sm:space-y-6'>
      {/* 电影类型 - 显示两级选择器 */}
      {type === 'movie' && (
        <div className='space-y-3 sm:space-y-4'>
          {/* 一级选择器 */}
          <div className='flex flex-col sm:flex-row sm:items-center gap-2'>
            <span className='text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400 min-w-[48px]'>
              分类
            </span>
            <div className='overflow-x-auto'>
              {renderCapsuleSelector(
                moviePrimaryOptions,
                primarySelection || moviePrimaryOptions[0].value,
                onPrimaryChange,
                true
              )}
            </div>
          </div>

          {/* 二级选择器 */}
          <div className='flex flex-col sm:flex-row sm:items-center gap-2'>
            <span className='text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400 min-w-[48px]'>
              地区
            </span>
            <div className='overflow-x-auto'>
              {renderCapsuleSelector(
                movieSecondaryOptions,
                secondarySelection || movieSecondaryOptions[0].value,
                onSecondaryChange,
                false
              )}
            </div>
          </div>

          {/* 类型（豆瓣 genres） */}
          <div className='flex flex-col sm:flex-row sm:items-center gap-2'>
            <span className='text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400 min-w-[48px]'>
              类型
            </span>
            <div className='overflow-x-auto max-w-full'>
              {renderScrollChips(
                movieGenreOptions,
                genreSelection || '全部',
                onGenreChange || (() => undefined)
              )}
            </div>
          </div>

          {/* 年份（豆瓣 year_range） */}
          <div className='flex flex-col sm:flex-row sm:items-center gap-2'>
            <span className='text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400 min-w-[48px]'>
              年份
            </span>
            <div className='overflow-x-auto max-w-full'>
              {renderScrollChips(
                movieYearOptions,
                yearSelection || '全部',
                onYearChange || (() => undefined)
              )}
            </div>
          </div>
        </div>
      )}

      {/* 电视剧类型 - 分类 + 类型 + 年份 */}
      {type === 'tv' && (
        <div className='space-y-3 sm:space-y-4'>
          <div className='flex flex-col sm:flex-row sm:items-center gap-2'>
            <span className='text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400 min-w-[48px]'>
              分类
            </span>
            <div className='overflow-x-auto'>
              {renderCapsuleSelector(
                tvOptions,
                secondarySelection || tvOptions[0].value,
                onSecondaryChange,
                false
              )}
            </div>
          </div>

          <div className='flex flex-col sm:flex-row sm:items-center gap-2'>
            <span className='text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400 min-w-[48px]'>
              类型
            </span>
            <div className='overflow-x-auto max-w-full'>
              {renderScrollChips(
                tvGenreOptions,
                genreSelection || '全部',
                onGenreChange || (() => undefined)
              )}
            </div>
          </div>

          <div className='flex flex-col sm:flex-row sm:items-center gap-2'>
            <span className='text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400 min-w-[48px]'>
              年份
            </span>
            <div className='overflow-x-auto max-w-full'>
              {renderScrollChips(
                movieYearOptions,
                yearSelection || '全部',
                onYearChange || (() => undefined)
              )}
            </div>
          </div>
        </div>
      )}

      {/* 综艺类型 - 分类 + 类型 + 年份 */}
      {type === 'show' && (
        <div className='space-y-3 sm:space-y-4'>
          <div className='flex flex-col sm:flex-row sm:items-center gap-2'>
            <span className='text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400 min-w-[48px]'>
              分类
            </span>
            <div className='overflow-x-auto'>
              {renderCapsuleSelector(
                showOptions,
                secondarySelection || showOptions[0].value,
                onSecondaryChange,
                false
              )}
            </div>
          </div>

          <div className='flex flex-col sm:flex-row sm:items-center gap-2'>
            <span className='text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400 min-w-[48px]'>
              类型
            </span>
            <div className='overflow-x-auto max-w-full'>
              {renderScrollChips(
                showGenreOptions,
                genreSelection || '全部',
                onGenreChange || (() => undefined)
              )}
            </div>
          </div>

          <div className='flex flex-col sm:flex-row sm:items-center gap-2'>
            <span className='text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400 min-w-[48px]'>
              年份
            </span>
            <div className='overflow-x-auto max-w-full'>
              {renderScrollChips(
                movieYearOptions,
                yearSelection || '全部',
                onYearChange || (() => undefined)
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DoubanSelector;
