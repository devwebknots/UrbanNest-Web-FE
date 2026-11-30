// planPhotos.js — plan-themed photos (Unsplash, free licence), chosen by the plan's SIZE (unit range). Single source for
// PM Subscription & Billing and Org PMS onboarding (Plan Selection).
//   ≤ 50 units → Starter (home-office desk) · ≤ 200 → Growth (growth dashboard) · larger capped range → Scale (team
//   planning) · no cap / custom pricing → Enterprise (executive win).   pos = the crop that frames the photo in a card strip
import imgPlanStarter from './plan-starter.jpg';
import imgPlanGrowth from './plan-growth.jpg';
import imgPlanScale from './plan-scale.jpg';
import imgPlanEnterprise from './plan-enterprise.jpg';

export const PLAN_PHOTO = {
  small:  { src: imgPlanStarter,    pos: 'center 60%' },
  medium: { src: imgPlanGrowth,     pos: 'center 40%' },
  large:  { src: imgPlanScale,      pos: 'center 45%' },
  top:    { src: imgPlanEnterprise, pos: 'center 40%' },
};

export const planPhotoFor = (plan, custom) => {
  const max = plan.unit_limit_max;
  if (custom || max == null) return PLAN_PHOTO.top;
  if (max <= 50) return PLAN_PHOTO.small;
  if (max <= 200) return PLAN_PHOTO.medium;
  return PLAN_PHOTO.large;
};
