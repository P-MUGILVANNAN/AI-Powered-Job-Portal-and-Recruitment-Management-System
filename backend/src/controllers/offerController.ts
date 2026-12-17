import { Request, Response } from 'express';
import PDFDocument from 'pdfkit';
import { OfferLetter, Application, Company, User } from '../models';
import { AppError } from '../utils/AppError';
import { sendSuccess, buildPagination } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { createNotification } from '../services/notificationService';
import { logAudit } from '../services/auditService';

export const createOffer = asyncHandler(async (req: Request, res: Response) => {
  const companyId = req.user!.companyId;
  const {
    applicationId,
    designation,
    department,
    salaryPackage,
    joiningDate,
    employmentType,
    workLocation,
    offerValidityDate,
    termsAndConditions,
    sendImmediately = true,
  } = req.body;

  const application = await Application.findOne({ _id: applicationId, companyId });
  if (!application) throw new AppError('Application not found', 404, 'NOT_FOUND');

  const [company, candidate] = await Promise.all([
    Company.findById(companyId),
    User.findById(application.candidateId),
  ]);
  if (!company || !candidate) throw new AppError('Company or candidate not found', 404, 'NOT_FOUND');

  const offer = await OfferLetter.findOneAndUpdate(
    { applicationId: application._id },
    {
      applicationId: application._id,
      jobId: application.jobId,
      companyId,
      candidateId: candidate._id,
      issuedBy: req.user!.id,
      candidateName: candidate.fullName,
      companyName: company.name,
      designation,
      department,
      salaryPackage,
      joiningDate: new Date(joiningDate),
      employmentType,
      workLocation,
      offerValidityDate: new Date(offerValidityDate),
      termsAndConditions,
      status: sendImmediately ? 'sent' : 'draft',
      sentAt: sendImmediately ? new Date() : undefined,
    },
    { upsert: true, new: true }
  );

  if (sendImmediately) {
    application.status = 'offer_released';
    application.pipelineStage = 'offer';
    await application.save();

    await createNotification({
      userId: candidate._id.toString(),
      eventType: 'offer_released',
      title: 'Job Offer Released!',
      message: `${company.name} has released an offer for ${designation}.`,
      link: '/candidate/offers',
      sendEmailNotification: true,
    });
  }

  await logAudit({
    req,
    action: 'CREATE_OFFER',
    resourceType: 'OfferLetter',
    resourceId: offer._id.toString(),
  });

  return sendSuccess(res, offer, 'Offer letter created', 201);
});

export const getOffers = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
  const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || '10', 10)));

  const query: Record<string, unknown> = {};
  if (req.user!.role === 'job_seeker') {
    query.candidateId = req.user!.id;
    query.status = { $ne: 'draft' };
  } else if (req.user!.role === 'employer') {
    query.companyId = req.user!.companyId;
  }

  const [offers, total] = await Promise.all([
    OfferLetter.find(query)
      .populate('jobId', 'title')
      .populate('companyId', 'name logoUrl')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    OfferLetter.countDocuments(query),
  ]);

  return sendSuccess(res, offers, 'Offers retrieved', 200, buildPagination(page, limit, total));
});

export const respondToOffer = asyncHandler(async (req: Request, res: Response) => {
  const { decision, remarks } = req.body as { decision: 'accepted' | 'rejected'; remarks?: string };
  const offer = await OfferLetter.findOne({ _id: req.params.id, candidateId: req.user!.id });
  if (!offer) throw new AppError('Offer letter not found', 404, 'NOT_FOUND');

  if (offer.status !== 'sent') {
    throw new AppError('This offer can no longer be responded to', 400, 'INVALID_OFFER_STATUS');
  }
  if (new Date(offer.offerValidityDate) < new Date()) {
    offer.status = 'expired';
    await offer.save();
    throw new AppError('This offer has expired and can no longer be accepted', 400, 'OFFER_EXPIRED');
  }

  offer.status = decision;
  offer.respondedAt = new Date();
  offer.candidateRemarks = remarks;
  await offer.save();

  await Application.findByIdAndUpdate(offer.applicationId, {
    status: decision === 'accepted' ? 'offer_accepted' : 'rejected',
    pipelineStage: decision === 'accepted' ? 'offer' : 'rejected',
  });

  await createNotification({
    userId: offer.issuedBy.toString(),
    eventType: `offer_${decision}`,
    title: `Offer ${decision === 'accepted' ? 'Accepted' : 'Declined'}`,
    message: `${offer.candidateName} has ${decision} the offer for ${offer.designation}.`,
    link: '/employer/offers',
    sendEmailNotification: true,
  });

  return sendSuccess(res, offer, `Offer ${decision} successfully`);
});

export const markOfferJoined = asyncHandler(async (req: Request, res: Response) => {
  const offer = await OfferLetter.findOne({ _id: req.params.id, companyId: req.user!.companyId });
  if (!offer) throw new AppError('Offer not found', 404, 'NOT_FOUND');

  offer.status = 'joined';
  offer.joinedAt = new Date();
  await offer.save();

  await Application.findByIdAndUpdate(offer.applicationId, {
    status: 'hired',
    pipelineStage: 'hired',
  });

  return sendSuccess(res, offer, 'Candidate marked as hired/joined');
});

export const downloadOfferPdf = asyncHandler(async (req: Request, res: Response) => {
  const offer = await OfferLetter.findById(req.params.id);
  if (!offer) throw new AppError('Offer not found', 404, 'NOT_FOUND');

  if (
    req.user!.role === 'job_seeker' &&
    offer.candidateId.toString() !== req.user!.id
  ) {
    throw new AppError('Unauthorized', 403, 'FORBIDDEN');
  }
  if (
    req.user!.role === 'employer' &&
    offer.companyId.toString() !== req.user!.companyId
  ) {
    throw new AppError('Unauthorized', 403, 'FORBIDDEN');
  }

  const doc = new PDFDocument({ margin: 50 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="Offer-${offer.designation.replace(/\s+/g, '_')}.pdf"`);
  doc.pipe(res);

  doc.fontSize(20).fillColor('#0F172A').text(offer.companyName, { align: 'left' });
  doc.moveDown(0.3);
  doc.fontSize(12).fillColor('#2563EB').text('OFFICIAL OFFER OF EMPLOYMENT');
  doc.moveDown(1);

  doc.fontSize(11).fillColor('#1E293B');
  doc.text(`Date: ${new Date(offer.createdAt).toDateString()}`);
  doc.text(`Candidate: ${offer.candidateName}`);
  doc.moveDown(1);

  doc.text(
    `Dear ${offer.candidateName},\n\nWe are pleased to offer you the position of ${offer.designation}` +
      (offer.department ? ` in the ${offer.department} department` : '') +
      ` at ${offer.companyName}.`
  );
  doc.moveDown(1);

  doc.fontSize(11).text(`Compensation: ${offer.salaryPackage.currency} ${offer.salaryPackage.amount.toLocaleString()} (${offer.salaryPackage.period})`);
  doc.text(`Employment Type: ${offer.employmentType}`);
  doc.text(`Work Location: ${offer.workLocation}`);
  doc.text(`Joining Date: ${new Date(offer.joiningDate).toDateString()}`);
  doc.text(`Offer Valid Until: ${new Date(offer.offerValidityDate).toDateString()}`);
  doc.moveDown(1);

  doc.fontSize(11).text('Terms and Conditions:', { underline: true });
  doc.moveDown(0.4);
  doc.fontSize(10).text(offer.termsAndConditions);
  doc.moveDown(2);
  doc.text(`Sincerely,\nRecruitment Team — ${offer.companyName}`);

  doc.end();
});
